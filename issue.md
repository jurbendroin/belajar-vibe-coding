# Fitur Login User (`POST /api/users/login`) & Tabel `sessions`

## Tujuan
Mengimplementasikan fitur login user pada project ini dengan cara memverifikasi `email` dan `password` (hash bcrypt) terhadap tabel `users`, membuat token session berupa **UUID**, menyimpannya ke tabel `sessions`, dan mengembalikan token tersebut ke client.

> **Konteks untuk implementor (Junior Programmer / Model AI):**
> Project ini sudah memiliki:
> - Setup Bun + ElysiaJS + Drizzle ORM + MySQL/MariaDB.
> - Tabel `users` di `src/db/schema.ts`.
> - Fitur registrasi user di `src/services/users-service.ts` (`registerUser`) dan `src/routes/users-route.ts` (`POST /api/users`).
> - Entry point `src/index.ts` yang sudah mendaftarkan `.use(usersRoutes)`.
>
> Tugas Anda adalah **menambahkan** tabel `sessions` dan fitur login tanpa merusak fitur registrasi yang sudah berjalan. **Tidak perlu menginstal dependency tambahan** karena `Bun.password.verify()` dan `crypto.randomUUID()` sudah bawaan Bun.

---

## Spesifikasi Teknis

### 1. Skema Tabel `sessions`
Tambahkan tabel baru bernama `sessions` di `src/db/schema.ts`:

| Kolom (DB) | Property (TS) | Tipe & Constraint |
| --- | --- | --- |
| `id` | `id` | `int`, `AUTO_INCREMENT`, `PRIMARY KEY` |
| `token` | `token` | `varchar(255)`, `NOT NULL` *(diisi UUID; disarankan `unique`)* |
| `user_id` | `userId` | `int`, `NOT NULL`, `FOREIGN KEY` → `users.id` |
| `created_at` | `createdAt` | `timestamp`, `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP` |

### 2. Kontrak API

- **Endpoint:** `POST /api/users/login`
- **Request Body:**
  ```json
  {
    "email": "eko@locahost",
    "password": "rahasia"
  }
  ```
- **Response Body (Success — HTTP `200`):**
  ```json
  {
    "data": "token"
  }
  ```
  *(Nilai `"token"` berupa string UUID hasil `crypto.randomUUID()` yang tersimpan di tabel `sessions`.)*
- **Response Body (Error — HTTP `401`):**
  ```json
  {
    "error": "Email atau password salah"
  }
  ```
  *(Gunakan pesan dan status yang sama baik ketika email tidak ditemukan maupun ketika password salah.)*

### 3. Struktur Folder & Penamaan File
Pertahankan konvensi yang sudah ada di dalam `src/`:
- `src/routes/` — routing ElysiaJS, format nama `<resource>-route.ts`
- `src/services/` — logika bisnis & query database, format nama `<resource>-service.ts`

```text
src/
├── db/
│   ├── index.ts              # tidak perlu diubah
│   └── schema.ts             # UPDATE: tambah definisi tabel sessions
├── routes/
│   ├── health.ts             # tidak perlu diubah
│   └── users-route.ts        # UPDATE: tambah route POST /api/users/login
├── services/
│   └── users-service.ts      # UPDATE: tambah logic loginUser & InvalidCredentialsError
└── index.ts                  # tidak perlu diubah (sudah .use(usersRoutes))
```

---

## Catatan Penting / Hal yang Perlu Dihindari
1. **Import database harus dari `../db/index`**, bukan `../db`, karena di repo ini terdapat file `src/db.ts` yang dapat menimpa resolusi modul folder `src/db/`.
2. **Gunakan `int("id").autoincrement().primaryKey()`**, bukan `serial()`, agar kompatibel dengan MariaDB. Pastikan `user_id` juga bertipe `int` (cocok dengan `users.id`) supaya foreign key valid.
3. **Jika `bun run db:push` gagal dengan `ER_MULTIPLE_PRI_KEY` pada tabel `users`:** ini adalah quirk `drizzle-kit` saat meng-introspect MariaDB. Jangan asal menghapus data di tabel `users`; buat tabel `sessions` dari SQL migrasi yang dihasilkan `bun run db:generate` (atau jalankan hanya perintah `CREATE TABLE sessions ...` ke database).
4. **Jangan perketat validasi email** dengan format regex/TLD yang menolak `"eko@locahost"`. Gunakan `t.String({ minLength: 1 })` seperti pada route registrasi.
5. **Jangan taruh query DB atau logika verifikasi password di file route.** Semua logika bisnis harus berada di `src/services/users-service.ts`.
6. **Jangan mengubah perilaku `POST /api/users`** (registrasi) yang sudah ada.
7. **Out of scope:** jangan menambahkan fitur logout, middleware auth, JWT, atau masa berlaku/expiry session pada issue ini.

---

## Tahapan Implementasi

### Tahap 1: Tambahkan Tabel `sessions` di `src/db/schema.ts`
- [ ] Buka `src/db/schema.ts`.
- [ ] Tanpa mengubah tabel `users` yang sudah ada, tambahkan ekspor tabel `sessions` menggunakan `mysqlTable("sessions", ...)`:
  - `id`: `int("id").autoincrement().primaryKey()`
  - `token`: `varchar("token", { length: 255 }).notNull().unique()`
  - `userId`: `int("user_id").notNull().references(() => users.id, { onDelete: "cascade" })`
  - `createdAt`: `timestamp("created_at").defaultNow().notNull()`
- [ ] Terapkan skema ke database MariaDB/MySQL:
  - Jalankan `bun run db:push`.
  - Jika muncul error `ER_MULTIPLE_PRI_KEY` pada tabel `users` yang sudah ada, jalankan `bun run db:generate` lalu terapkan query `CREATE TABLE sessions ...` ke database tanpa menghapus tabel `users`.
- [ ] Verifikasi tabel `sessions` sudah benar-benar terbentuk di database beserta foreign key `user_id` → `users(id)`.

### Tahap 2: Tambahkan Logika Login di `src/services/users-service.ts`
Ikuti pola yang sudah ada pada `RegisterUserInput`, `EmailAlreadyExistsError`, dan `registerUser`:
- [ ] Import `sessions` dari `../db/schema` (pastikan import `db` tetap dari `../db/index`).
- [ ] Tambahkan interface `LoginUserInput`:
  - `email: string`
  - `password: string`
- [ ] Tambahkan custom error `InvalidCredentialsError extends Error` dengan pesan `"Email atau password salah"` dan `this.name = "InvalidCredentialsError"`.
- [ ] Tambahkan fungsi `export async function loginUser(input: LoginUserInput): Promise<string>`:
  1. Query tabel `users` berdasarkan `email` (`.where(eq(users.email, input.email)).limit(1)`), ambil kolom `id` dan `password`.
  2. Jika hasil query kosong, lempar `new InvalidCredentialsError()`.
  3. Verifikasi password menggunakan `await Bun.password.verify(input.password, user.password)`.
  4. Jika hasil verifikasi `false`, lempar `new InvalidCredentialsError()`.
  5. Buat token UUID baru dengan `const token = crypto.randomUUID()`.
  6. Simpan session ke tabel `sessions` menggunakan `await db.insert(sessions).values({ token, userId: user.id })`.
  7. Kembalikan `token`.

### Tahap 3: Tambahkan Endpoint `POST /api/users/login` di `src/routes/users-route.ts`
- [ ] Import `InvalidCredentialsError` dan `loginUser` dari `../services/users-service`.
- [ ] Chain `.post("/api/users/login", ...)` pada `usersRoutes` yang sudah ada (sehingga tetap terekspor dari satu instance `usersRoutes` dan tidak perlu mengubah `src/index.ts`).
- [ ] Tambahkan validasi request body menggunakan schema Elysia `t`:
  - `email: t.String({ minLength: 1 })`
  - `password: t.String({ minLength: 1 })`
- [ ] Di dalam handler:
  1. Panggil `const token = await loginUser(body)`.
  2. Jika berhasil: atur `set.status = 200` dan return `{ data: token }`.
  3. Jika tertangkap `error instanceof InvalidCredentialsError`: atur `set.status = 401` dan return `{ error: "Email atau password salah" }`.
  4. Jika error tak terduga lainnya: atur `set.status = 500` dan return `{ error: "Terjadi kesalahan pada server" }` (jangan bocorkan stack trace atau pesan error DB ke response).

### Tahap 4: Verifikasi & Pengujian
- [ ] Jalankan pengecekan tipe TypeScript:
  ```bash
  bun run typecheck
  ```
  Pastikan tidak ada error.
- [ ] Pastikan server berjalan (`bun run dev` atau `bun run start`).
- [ ] Siapkan minimal 1 user yang sudah terdaftar (bisa memakai user hasil registrasi `POST /api/users` seperti `eko@locahost` / `rahasia`).
- [ ] Uji semua skenario berikut terhadap `POST /api/users/login`:
  1. **Login sukses** (email & password benar):
     - HTTP status `200`
     - Body `{ "data": "<string-uuid>" }`
     - Pastikan ada baris baru di tabel `sessions` dengan `token` yang sama persis dan `user_id` sesuai user tersebut.
  2. **Email tidak terdaftar**:
     - HTTP status `401`
     - Body `{ "error": "Email atau password salah" }`
     - Pastikan tidak ada baris baru yang masuk ke tabel `sessions`.
  3. **Password salah** (email benar):
     - HTTP status `401`
     - Body `{ "error": "Email atau password salah" }`
     - Pastikan tidak ada baris baru yang masuk ke tabel `sessions`.
  4. **Request body kosong atau tidak lengkap**:
     - Ditolak oleh validasi ElysiaJS (HTTP `400` / `422`).
- [ ] Pastikan endpoint lama `POST /api/users` tetap berjalan normal (tidak terpengaruh perubahan).

---

## Kriteria Selesai (Acceptance Criteria)
- [ ] Tabel `sessions` ada di database dengan kolom `id`, `token` (UUID), `user_id` (FK ke `users.id`), dan `created_at` (`DEFAULT CURRENT_TIMESTAMP`).
- [ ] `POST /api/users/login` dengan kredensial benar mengembalikan HTTP `200` dan `{ "data": "<uuid>" }`, serta menyimpan session ke tabel `sessions`.
- [ ] `POST /api/users/login` dengan email tidak ditemukan atau password salah mengembalikan HTTP `401` dan `{ "error": "Email atau password salah" }`.
- [ ] Request body tidak valid ditolak dengan HTTP `400` / `422`.
- [ ] Logika bisnis & query database berada di `src/services/users-service.ts`, sedangkan definisi route & validasi HTTP berada di `src/routes/users-route.ts`.
- [ ] `bun run typecheck` lulus tanpa error.
- [ ] Fitur registrasi `POST /api/users` tetap berfungsi seperti sebelumnya.
