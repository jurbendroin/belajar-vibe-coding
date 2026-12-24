# Fitur Registrasi User Baru (`POST /api/users`)

## Tujuan
Mengimplementasikan fitur registrasi user baru dengan menyimpan data user ke tabel `users` di database MySQL/MariaDB menggunakan **ElysiaJS**, **Drizzle ORM**, dan hashing password **bcrypt**, dengan pemisahan layer `routes` dan `services`.

> **Catatan untuk implementor:** Project ini sudah memiliki setup dasar Bun, ElysiaJS, Drizzle ORM, dan koneksi MySQL/MariaDB. Ikuti tahapan di bawah secara berurutan dan sesuaikan dengan file yang sudah ada di repository.

---

## Spesifikasi Teknis

### 1. Skema Tabel `users`
Pastikan tabel `users` memiliki kolom berikut:
- `id`: `int` auto increment, primary key
- `name`: `varchar(255)` `not null`
- `email`: `varchar(255)` `not null`, `unique`
- `password`: `varchar(255)` `not null` *(menyimpan hasil hash bcrypt, bukan plaintext)*
- `created_at`: `timestamp` `default current_timestamp` (`defaultNow()`)

### 2. Kontrak API
- **Endpoint:** `POST /api/users`
- **Request Body:**
  ```json
  {
    "name": "Eko",
    "email": "eko@locahost",
    "password": "rahasia"
  }
  ```
- **Response Body (Success):**
  ```json
  {
    "data": "OK"
  }
  ```
  *(Gunakan HTTP status `201` atau `200`.)*
- **Response Body (Error — Email Sudah Terdaftar):**
  ```json
  {
    "error": "Email sudah terdaftar"
  }
  ```
  *(Gunakan HTTP status `400` atau `409`.)*

### 3. Struktur Folder & Penamaan File
Di dalam `src/`:
- `src/routes/` — berisi routing ElysiaJS, gunakan format `<nama>-route.ts` (contoh: `src/routes/users-route.ts`)
- `src/services/` — berisi logika bisnis aplikasi, gunakan format `<nama>-service.ts` (contoh: `src/services/users-service.ts`)

```text
src/
├── db/
│   ├── index.ts
│   └── schema.ts
├── routes/
│   ├── health.ts             # sudah ada
│   └── users-route.ts        # route baru untuk /api/users
├── services/
│   └── users-service.ts      # service baru untuk logika bisnis user
└── index.ts
```

---

## Tahapan Implementasi

### Tahap 1: Perbarui Skema Database (`src/db/schema.ts`)
- [ ] Buka `src/db/schema.ts` (tabel `users` sudah ada tanpa kolom `password`).
- [ ] Tambahkan kolom `password` bertipe `varchar("password", { length: 255 }).notNull()`.
- [ ] Pastikan kolom lainnya tetap sesuai spesifikasi:
  - `id`: `int("id").autoincrement().primaryKey()`
  - `name`: `varchar("name", { length: 255 }).notNull()`
  - `email`: `varchar("email", { length: 255 }).notNull().unique()`
  - `createdAt`: `timestamp("created_at").defaultNow().notNull()`
- [ ] Terapkan perubahan skema ke database dengan `bun run db:push` (dan update migrasi dengan `bun run db:generate` bila memakai folder `drizzle/`).

### Tahap 2: Siapkan Hashing Password (bcrypt)
- [ ] Untuk membuat hash bcrypt yang kompatibel dengan Bun di Windows tanpa masalah kompilasi native, pilih salah satu:
  - **Opsi yang disarankan (bawaan Bun):** gunakan `await Bun.password.hash(password, { algorithm: "bcrypt" })` — tidak perlu instal package tambahan.
  - **Opsi alternatif:** instal `bcryptjs` (`bun add bcryptjs` dan `bun add -d @types/bcryptjs`).
- [ ] Pastikan hasil hash selalu diawali format bcrypt (`$2a$` / `$2b$` / `$2y$`) dan tidak pernah menyimpan atau mengembalikan password asli.

### Tahap 3: Buat Service Layer (`src/services/users-service.ts`)
- [ ] Buat folder `src/services/` dan file `src/services/users-service.ts`.
- [ ] Buat fungsi registrasi user (misal `registerUser(input)`), yang menerima `{ name, email, password }`.
- [ ] Implementasikan alur logika bisnis berikut:
  1. Cek apakah `email` sudah ada di tabel `users` menggunakan Drizzle (`db.select().from(users).where(eq(users.email, email))`).
  2. Jika sudah ada, lempar error atau kembalikan status gagal dengan pesan `"Email sudah terdaftar"`.
  3. Hash `password` menggunakan bcrypt.
  4. Simpan data user baru (`name`, `email`, `password` yang sudah di-hash) ke tabel `users` dengan `db.insert(users).values(...)`.
  5. Kembalikan hasil sukses agar route dapat merespons `{ "data": "OK" }`.
- [ ] Pastikan logic bisnis, query database, dan hashing berada di file service ini, bukan di dalam file route.

### Tahap 4: Buat Route Layer (`src/routes/users-route.ts`)
- [ ] Buat file `src/routes/users-route.ts`.
- [ ] Buat instance `Elysia` (misal dengan prefix `/api` atau langsung path `/api/users`) dan definisikan handler `POST /api/users`.
- [ ] Tambahkan validasi request body menggunakan schema `t` bawaan ElysiaJS (`name`, `email`, `password` bertipe string dan tidak kosong).
  - *Catatan:* Gunakan `t.String({ minLength: 1 })` untuk `email` (jangan terlalu ketat menolak format seperti `"eko@locahost"` jika pengujian memakai email tanpa TLD seperti pada contoh Request Body).
- [ ] Panggil fungsi dari `src/services/users-service.ts` di dalam handler route.
- [ ] Tangani response:
  - Jika berhasil: atur status `201` (atau `200`) dan return `{ data: "OK" }`.
  - Jika email sudah terdaftar (atau duplicate key dari MySQL): atur status `400` (atau `409`) dan return `{ error: "Email sudah terdaftar" }`.
  - Jika terjadi error tak terduga lainnya: atur status `500` dan kembalikan response `{ error: "..." }` tanpa membocorkan detail sensitif.

### Tahap 5: Daftarkan Route di Entry Point (`src/index.ts`)
- [ ] Buka `src/index.ts`.
- [ ] Import `usersRoutes` dari `./routes/users-route` dan daftarkan ke instance `app` menggunakan `.use(usersRoutes)`.

### Tahap 6: Verifikasi & Pengujian
- [ ] Jalankan typecheck:
  ```bash
  bun run typecheck
  ```
- [ ] Jalankan server (`bun run dev` atau `bun run start`).
- [ ] Uji kasus **registrasi berhasil** (`POST /api/users` dengan payload contoh):
  - Pastikan response HTTP sukses dan body `{ "data": "OK" }`.
  - Pastikan data tersimpan di tabel `users` dan kolom `password` berisi hash bcrypt (bukan `"rahasia"`).
- [ ] Uji kasus **email duplikat** (`POST /api/users` dengan email yang sama):
  - Pastikan response HTTP error (`400` / `409`) dan body `{ "error": "Email sudah terdaftar" }`.
- [ ] Uji kasus **request body tidak lengkap / kosong**:
  - Pastikan ditolak dengan status `400` / `422`.

---

## Kriteria Selesai (Acceptance Criteria)
- [ ] Tabel `users` di database memiliki kolom `id`, `name`, `email`, `password`, dan `created_at` sesuai spesifikasi.
- [ ] Folder dan nama file mengikuti struktur `src/routes/users-route.ts` dan `src/services/users-service.ts`.
- [ ] `POST /api/users` berhasil membuat user baru dengan password ter-hash bcrypt dan mengembalikan `{ "data": "OK" }`.
- [ ] `POST /api/users` dengan email yang sudah ada mengembalikan `{ "error": "Email sudah terdaftar" }`.
- [ ] `bun run typecheck` lolos tanpa error.
