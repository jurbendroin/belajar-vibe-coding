# Fitur Logout User (`DELETE /api/users/logout`)

## Tujuan
Mengimplementasikan endpoint logout user dengan menghapus token session dari tabel `sessions` berdasarkan header `Authorization: Bearer <token>`, sehingga token tersebut tidak lagi valid untuk mengakses endpoint yang membutuhkan autentikasi (seperti `GET /api/users/current`).

> **Konteks untuk implementor (Junior Programmer / Model AI):**
> Project ini sudah memiliki:
> - Tabel `users` dan tabel `sessions` (`id`, `token`, `user_id`, `created_at`) di `src/db/schema.ts`.
> - Fitur registrasi (`POST /api/users`), login (`POST /api/users/login`), dan get current user (`GET /api/users/current`).
> - `UnauthorizedError` di `src/services/users-service.ts` dan pola parsing header `Authorization: Bearer <token>` di `src/routes/users-route.ts`.
> - `src/index.ts` yang sudah mendaftarkan `.use(usersRoutes)`.
>
> **Catatan penting terkait token:** Token login disimpan di tabel **`sessions`** (kolom `sessions.token` yang berelasi ke `users.id`), **bukan** di tabel `users`. Oleh karena itu, **tidak perlu mengubah skema database** dan **tidak perlu menginstal dependency baru**.

---

## Spesifikasi Teknis

### 1. Kontrak API

- **Endpoint:** `DELETE /api/users/logout`
- **Header Wajib:**
  ```http
  Authorization: Bearer <token>
  ```
- **Perilaku saat sukses:**
  - Hapus baris di tabel `sessions` yang memiliki `token` sesuai nilai Bearer token pada header.
- **Response Body (Success — HTTP `200`):**
  ```json
  {
    "data": "OK"
  }
  ```
- **Response Body (Error — HTTP `401`):**
  ```json
  {
    "error": "Unauthorized"
  }
  ```
  *(Catatan: pada draft awal tertulis `"Unthorized"`; diimplementasikan menggunakan ejaan standar `"Unauthorized"` agar konsisten dengan `GET /api/users/current`.)*

### 2. Struktur Folder & Penamaan File
Pertahankan konvensi yang sudah ada di dalam `src/`:
- `src/routes/` — routing ElysiaJS, format nama `<resource>-route.ts`
- `src/services/` — logika bisnis & query database, format nama `<resource>-service.ts`

```text
src/
├── db/
│   ├── index.ts              # tidak perlu diubah
│   └── schema.ts             # tidak perlu diubah (tabel users & sessions sudah ada)
├── routes/
│   ├── health.ts             # tidak perlu diubah
│   └── users-route.ts        # UPDATE: tambah route DELETE /api/users/logout
├── services/
│   └── users-service.ts      # UPDATE: tambah fungsi logoutUser
└── index.ts                  # tidak perlu diubah (sudah .use(usersRoutes))
```

---

## Catatan Penting / Hal yang Perlu Dihindari
1. **Jangan membuat atau mencari kolom `token` di tabel `users`.** Token berada di tabel `sessions` (`sessions.token`).
2. **Jangan gunakan `.returning()` pada `db.delete(sessions)`.** Drizzle ORM untuk MySQL/MariaDB (`mysql2`) tidak mendukung `.returning()`. Gunakan `const [result] = await db.delete(sessions).where(eq(sessions.token, token));` lalu cek `result.affectedRows === 0` untuk mendeteksi token yang tidak ditemukan.
3. **Import database harus tetap dari `../db/index`**, bukan `../db`, karena ada file `src/db.ts` yang dapat menimpa resolusi modul folder `src/db/`.
4. **Reuse `UnauthorizedError`** yang sudah ada di `src/services/users-service.ts` — jangan membuat class error duplikat.
5. **Hanya hapus token yang dikirim pada request ini**, bukan seluruh session milik user (agar logout di satu perangkat/sesi tidak ikut menghapus sesi lain).
6. **Jangan mengubah perilaku** `POST /api/users`, `POST /api/users/login`, dan `GET /api/users/current`.
7. **Out of scope:** jangan menambahkan fitur "logout all devices", middleware auth global, JWT, atau expired session pada issue ini.

---

## Tahapan Implementasi

### Tahap 1: Tambahkan Logika `logoutUser` di `src/services/users-service.ts`
- [ ] Buka `src/services/users-service.ts` (pastikan `db` diimpor dari `../db/index`, `eq` dari `drizzle-orm`, dan `sessions` dari `../db/schema`).
- [ ] Tambahkan fungsi `export async function logoutUser(token: string): Promise<void>`:
  1. Jika `!token.trim()`, lempar `new UnauthorizedError()`.
  2. Hapus session berdasarkan `token`:
     ```ts
     const [result] = await db
       .delete(sessions)
       .where(eq(sessions.token, token));
     ```
  3. Periksa `result.affectedRows`: jika `result.affectedRows === 0` (token tidak ditemukan di tabel `sessions`), lempar `new UnauthorizedError()`.

### Tahap 2: Tambahkan Endpoint `DELETE /api/users/logout` di `src/routes/users-route.ts`
- [ ] Import `logoutUser` dari `../services/users-service` (`UnauthorizedError` sudah diimpor).
- [ ] *(Opsional tapi disarankan agar tidak duplikasi)* Anda boleh mengekstrak logika parsing header `Authorization: Bearer <token>` menjadi helper kecil di dalam `src/routes/users-route.ts` (tanpa mengubah perilaku `GET /api/users/current`).
- [ ] Chain `.delete("/api/users/logout", ...)` pada `usersRoutes` yang sudah ada (sehingga otomatis terdaftar lewat `.use(usersRoutes)` di `src/index.ts`).
- [ ] Di dalam handler `async ({ headers, set }) => { ... }`:
  1. Ambil header `authorization` dan validasi harus diawali `"Bearer "` dengan token non-kosong setelah di-trim.
  2. Jika header tidak ada, format salah, atau token kosong: atur `set.status = 401` dan return `{ error: "Unauthorized" }`.
  3. Panggil `await logoutUser(token)`.
  4. Jika berhasil: atur `set.status = 200` dan return `{ data: "OK" }`.
  5. Jika tertangkap `error instanceof UnauthorizedError`: atur `set.status = 401` dan return `{ error: "Unauthorized" }`.
  6. Jika error tak terduga lainnya: atur `set.status = 500` dan return `{ error: "Terjadi kesalahan pada server" }` (jangan bocorkan stack trace atau detail DB).

### Tahap 3: Verifikasi & Pengujian
- [ ] Jalankan pengecekan tipe TypeScript:
  ```bash
  bun run typecheck
  ```
  Pastikan tidak ada error.
- [ ] Jalankan server (`bun run dev` atau `bun run start`).
- [ ] Dapatkan token valid baru melalui `POST /api/users/login`.
- [ ] Uji semua skenario berikut terhadap `DELETE /api/users/logout`:
  1. **Logout sukses** (`Authorization: Bearer <token-valid>`):
     - HTTP status `200`.
     - Body `{ "data": "OK" }`.
     - Baris dengan `token` tersebut **sudah terhapus** dari tabel `sessions`.
     - Memanggil `GET /api/users/current` dengan token yang baru saja di-logout harus menghasilkan HTTP `401` `{ "error": "Unauthorized" }`.
  2. **Logout ulang dengan token yang sama** (sudah terhapus):
     - HTTP status `401`.
     - Body `{ "error": "Unauthorized" }`.
  3. **Tanpa header `Authorization`**:
     - HTTP status `401`.
     - Body `{ "error": "Unauthorized" }`.
  4. **Format header salah** (tanpa prefix `Bearer ` atau token kosong):
     - HTTP status `401`.
     - Body `{ "error": "Unauthorized" }`.
  5. **Token tidak ditemukan / palsu** (`Authorization: Bearer token-tidak-valid`):
     - HTTP status `401`.
     - Body `{ "error": "Unauthorized" }`.
- [ ] Pastikan `POST /api/users`, `POST /api/users/login`, dan `GET /api/users/current` tetap berjalan normal.

---

## Kriteria Selesai (Acceptance Criteria)
- [ ] `DELETE /api/users/logout` dengan `Authorization: Bearer <token-valid>` mengembalikan HTTP `200` `{ "data": "OK" }` dan menghapus baris token tersebut dari tabel `sessions`.
- [ ] Setelah logout berhasil, token tersebut tidak lagi bisa digunakan di `GET /api/users/current` maupun di-logout ulang (mengembalikan HTTP `401` `{ "error": "Unauthorized" }`).
- [ ] `DELETE /api/users/logout` tanpa header, format header salah, atau token tidak ditemukan mengembalikan HTTP `401` `{ "error": "Unauthorized" }`.
- [ ] Tidak ada perubahan skema database (tetap memakai tabel `users` dan `sessions` yang sudah ada).
- [ ] Logika bisnis & query database berada di `src/services/users-service.ts`, sedangkan routing & parsing header HTTP berada di `src/routes/users-route.ts`.
- [ ] `bun run typecheck` lulus tanpa error.
- [ ] Endpoint `POST /api/users`, `POST /api/users/login`, dan `GET /api/users/current` tetap berfungsi normal.
