# Fitur Get Current User (`GET /api/users/current`)

## Tujuan
Mengimplementasikan endpoint untuk mengambil data profil user yang sedang login berdasarkan token session yang dikirim melalui header `Authorization: Bearer <token>`.

> **Konteks untuk implementor (Junior Programmer / Model AI):**
> Project ini sudah memiliki:
> - Tabel `users` (`id`, `name`, `email`, `password`, `created_at`) dan tabel `sessions` (`id`, `token`, `user_id`, `created_at`) di `src/db/schema.ts`.
> - Fitur registrasi (`POST /api/users`) dan login (`POST /api/users/login`) di `src/services/users-service.ts` dan `src/routes/users-route.ts`.
> - `src/index.ts` yang sudah mendaftarkan `.use(usersRoutes)`.
>
> **Catatan penting terkait token:** Token login disimpan di tabel **`sessions`** (kolom `sessions.token` yang berelasi ke `users.id`), **bukan** di tabel `users`. Oleh karena itu, **tidak perlu mengubah skema database** dan **tidak perlu menginstal dependency baru**.

---

## Spesifikasi Teknis

### 1. Kontrak API

- **Endpoint:** `GET /api/users/current`
- **Header Wajib:**
  ```http
  Authorization: Bearer <token>
  ```
- **Response Body (Success — HTTP `200`):**
  ```json
  {
    "data": {
      "id": 1,
      "name": "Eko",
      "email": "eko@locahost",
      "created_at": "2026-12-25T00:37:54.000Z"
    }
  }
  ```
  *(Pastikan field `password` **tidak pernah** ikut dikembalikan, dan nama field waktu menggunakan `created_at` sesuai kontrak.)*
- **Response Body (Error — HTTP `401`):**
  ```json
  {
    "error": "Unauthorized"
  }
  ```
  *(Catatan: pada draft awal tertulis `"Unthorized"`; diimplementasikan menggunakan ejaan standar `"Unauthorized"`.)*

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
│   └── users-route.ts        # UPDATE: tambah route GET /api/users/current
├── services/
│   └── users-service.ts      # UPDATE: tambah UnauthorizedError & getCurrentUser
└── index.ts                  # tidak perlu diubah (sudah .use(usersRoutes))
```

---

## Catatan Penting / Hal yang Perlu Dihindari
1. **Jangan membuat kolom `token` di tabel `users`.** Gunakan tabel `sessions` (`innerJoin` antara `sessions` dan `users` lewat `sessions.userId = users.id`).
2. **Import database harus tetap dari `../db/index`**, bukan `../db`, karena ada file `src/db.ts` di repo ini yang dapat menimpa resolusi modul folder `src/db/`.
3. **Jangan kembalikan kolom `password`** ke response API. Pilih hanya `id`, `name`, `email`, dan `createdAt` saat melakukan query Drizzle.
4. **Perhatikan penamaan field response:** properti Drizzle di `src/db/schema.ts` adalah `createdAt` (camelCase), sedangkan kontrak API meminta `created_at` (snake_case). Lakukan mapping saat mengembalikan object user.
5. **Parsing header `Authorization` harus ketat tapi aman:**
   - Jika header tidak ada → `401` `{ "error": "Unauthorized" }`.
   - Jika tidak diawali `"Bearer "` (atau token setelah `"Bearer "` kosong/spasi saja) → `401` `{ "error": "Unauthorized" }`.
   - Jika token tidak ditemukan di tabel `sessions` → `401` `{ "error": "Unauthorized" }`.
6. **Jangan mengubah perilaku `POST /api/users` dan `POST /api/users/login`** yang sudah berjalan.
7. **Out of scope:** jangan menambahkan middleware global, JWT, refresh token, atau endpoint logout pada issue ini.

---

## Tahapan Implementasi

### Tahap 1: Tambahkan Logika `getCurrentUser` di `src/services/users-service.ts`
Ikuti pola yang sudah ada pada `EmailAlreadyExistsError` dan `InvalidCredentialsError`:
- [ ] Pastikan import `db` tetap dari `../db/index`, dan `sessions`, `users` dari `../db/schema`.
- [ ] Tambahkan interface `CurrentUser`:
  - `id: number`
  - `name: string`
  - `email: string`
  - `created_at: Date`
- [ ] Tambahkan custom error `UnauthorizedError extends Error` dengan pesan `"Unauthorized"` dan `this.name = "UnauthorizedError"`.
- [ ] Tambahkan fungsi `export async function getCurrentUser(token: string): Promise<CurrentUser>`:
  1. Jika `!token.trim()`, lempar `new UnauthorizedError()`.
  2. Query gabungan (`innerJoin`) dari tabel `sessions` ke tabel `users` berdasarkan `eq(sessions.userId, users.id)` dan filter `eq(sessions.token, token)` dengan `.limit(1)`:
     - Select hanya: `id: users.id`, `name: users.name`, `email: users.email`, `createdAt: users.createdAt`.
  3. Jika hasil query kosong, lempar `new UnauthorizedError()`.
  4. Kembalikan object sesuai format API:
     ```ts
     return {
       id: user.id,
       name: user.name,
       email: user.email,
       created_at: user.createdAt,
     };
     ```

### Tahap 2: Tambahkan Endpoint `GET /api/users/current` di `src/routes/users-route.ts`
- [ ] Import `UnauthorizedError` dan `getCurrentUser` dari `../services/users-service`.
- [ ] Chain `.get("/api/users/current", ...)` pada `usersRoutes` yang sudah ada (sehingga otomatis terdaftar lewat `.use(usersRoutes)` di `src/index.ts`).
- [ ] Di dalam handler `async ({ headers, set }) => { ... }`:
  1. Ambil nilai header `const authorization = headers.authorization;`.
  2. Validasi format `Bearer <token>`:
     - Pastikan `authorization` ada dan diawali `"Bearer "` (misal `authorization.startsWith("Bearer ")`).
     - Ambil token: `const token = authorization.slice("Bearer ".length).trim();`.
     - Jika tidak valid atau `token` kosong: atur `set.status = 401` dan return `{ error: "Unauthorized" }`.
  3. Panggil `const user = await getCurrentUser(token)`.
  4. Jika berhasil: atur `set.status = 200` dan return `{ data: user }`.
  5. Jika tertangkap `error instanceof UnauthorizedError`: atur `set.status = 401` dan return `{ error: "Unauthorized" }`.
  6. Jika error tak terduga lainnya: atur `set.status = 500` dan return `{ error: "Terjadi kesalahan pada server" }` (jangan bocorkan stack trace atau detail DB).

### Tahap 3: Verifikasi & Pengujian
- [ ] Jalankan pengecekan tipe TypeScript:
  ```bash
  bun run typecheck
  ```
  Pastikan tidak ada error.
- [ ] Jalankan server (`bun run dev` atau `bun run start`).
- [ ] Dapatkan token valid dengan login melalui `POST /api/users/login` (atau gunakan token yang sudah ada di tabel `sessions`).
- [ ] Uji semua skenario berikut terhadap `GET /api/users/current`:
  1. **Token valid** (`Authorization: Bearer <token-valid>`):
     - HTTP status `200`.
     - Body berisi `{ "data": { "id", "name", "email", "created_at" } }`.
     - Pastikan **tidak ada** field `password` di response.
  2. **Tanpa header `Authorization`**:
     - HTTP status `401`.
     - Body `{ "error": "Unauthorized" }`.
  3. **Format header salah** (misal `Authorization: <token>` tanpa `Bearer `, atau `Authorization: Bearer ` kosong):
     - HTTP status `401`.
     - Body `{ "error": "Unauthorized" }`.
  4. **Token tidak ditemukan / palsu** (`Authorization: Bearer token-tidak-valid`):
     - HTTP status `401`.
     - Body `{ "error": "Unauthorized" }`.
- [ ] Pastikan endpoint `POST /api/users` dan `POST /api/users/login` tetap berjalan normal.

---

## Kriteria Selesai (Acceptance Criteria)
- [ ] `GET /api/users/current` dengan `Authorization: Bearer <token-valid>` mengembalikan HTTP `200` dan `{ "data": { "id", "name", "email", "created_at" } }` tanpa field `password`.
- [ ] `GET /api/users/current` tanpa header, format header salah, atau token tidak ditemukan di tabel `sessions` mengembalikan HTTP `401` dan `{ "error": "Unauthorized" }`.
- [ ] Tidak ada perubahan skema database (tetap memakai tabel `users` dan `sessions` yang sudah ada).
- [ ] Logika bisnis & query database berada di `src/services/users-service.ts`, sedangkan routing & parsing header HTTP berada di `src/routes/users-route.ts`.
- [ ] `bun run typecheck` lulus tanpa error.
- [ ] Endpoint `POST /api/users` dan `POST /api/users/login` tidak terpengaruh dan tetap berfungsi.
