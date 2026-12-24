# Setup Project Baru: Bun + ElysiaJS + Drizzle + MySQL

## Tujuan
Membuat fondasi project backend baru di folder repository ini menggunakan **Bun**, **ElysiaJS**, **Drizzle ORM**, dan **MySQL** sehingga siap digunakan untuk pengembangan fitur berikutnya.

> **Catatan cakupan:** Dokumen ini sengaja dibuat high-level. Fokus pada pondasi yang bersih, rapi, dan berjalan tanpa menambahkan logika bisnis yang kompleks terlebih dahulu.

## Tech Stack
- **Runtime & Package Manager:** Bun
- **Web Framework:** ElysiaJS
- **ORM:** Drizzle ORM (+ `drizzle-kit` untuk migrasi)
- **Database:** MySQL (gunakan driver yang kompatibel dengan Drizzle dan Bun, seperti `mysql2`)

## Prasyarat
- Bun sudah terinstal di mesin development.
- Server MySQL sudah tersedia dan berjalan (lokal, Docker, atau remote) beserta database kosong untuk project ini.

## Rencana Langkah Kerja

### 1. Inisialisasi Project & Dependency
- [ ] Inisialisasi project Bun di root folder ini (pastikan file yang sudah ada tidak terhapus atau tertimpa sembarangan).
- [ ] Instal dependency utama: `elysia`, `drizzle-orm`, dan driver MySQL (`mysql2`).
- [ ] Instal dev dependency yang dibutuhkan untuk workflow Drizzle (seperti `drizzle-kit`) dan pastikan konfigurasi TypeScript berjalan baik dengan Bun.
- [ ] Pastikan file `.gitignore` mencakup `node_modules`, `.env`, dan file output/sementara yang tidak perlu di-commit.

### 2. Struktur Folder
- [ ] Buat struktur folder yang sederhana dan mudah dikembangkan, misalnya:
  ```text
  .
  ├── drizzle/              # Hasil generate migrasi SQL (opsional, dari drizzle-kit)
  ├── src/
  │   ├── db/
  │   │   ├── index.ts      # Inisialisasi koneksi MySQL & instance Drizzle
  │   │   └── schema.ts     # Definisi tabel database
  │   ├── routes/           # Kumpulan route/endpoint ElysiaJS
  │   └── index.ts          # Entry point server ElysiaJS
  ├── .env.example          # Template environment variable
  ├── .gitignore
  ├── drizzle.config.ts     # Konfigurasi drizzle-kit
  ├── package.json
  ├── tsconfig.json
  └── README.md
  ```
  *(Boleh disesuaikan sedikit jika ada kebutuhan, selama pemisahan antara server, route, dan database tetap jelas.)*

### 3. Konfigurasi Environment
- [ ] Siapkan file `.env.example` berisi placeholder konfigurasi yang diperlukan, minimal:
  - `PORT` (port server)
  - `DATABASE_URL` (atau variabel terpisah seperti host, port, user, password, nama database)
- [ ] Buat file `.env` lokal dari `.env.example` (jangan di-commit ke Git).
- [ ] Pastikan tidak ada kredensial database yang di-hardcode di dalam source code.

### 4. Konfigurasi Database & Drizzle
- [ ] Buat konfigurasi koneksi MySQL dan ekspor instance Drizzle di `src/db/index.ts`.
- [ ] Buat konfigurasi `drizzle.config.ts` yang mengarah ke dialect `mysql`, file schema, folder output migrasi, dan kredensial dari environment variable.
- [ ] Tambahkan 1 contoh tabel sederhana di `src/db/schema.ts` hanya untuk memverifikasi migrasi/push dan query berjalan lancar.
- [ ] Verifikasi pembuatan dan penerapan migrasi (atau push schema) ke database MySQL.

### 5. Setup Server ElysiaJS
- [ ] Buat server dasar ElysiaJS di `src/index.ts` yang membaca port dari environment variable.
- [ ] Sediakan endpoint dasar untuk verifikasi:
  - `GET /` — mengembalikan respons sederhana bahwa API aktif.
  - `GET /health` — mengecek status server dan koneksi ke database MySQL (kembalikan status error yang sesuai jika DB tidak terhubung).
- [ ] Pisahkan contoh route ke folder `src/routes/` jika sudah mulai bertambah agar `src/index.ts` tetap ringkas.

### 6. Script di `package.json`
- [ ] Tambahkan script agar workflow harian mudah dijalankan, minimal untuk:
  - Menjalankan server mode development (dengan auto-reload Bun).
  - Menjalankan server mode production/start.
  - Menjalankan perintah Drizzle (`generate`, `migrate` / `push`, dan opsional `studio`).

### 7. Dokumentasi Singkat
- [ ] Buat `README.md` ringkas yang menjelaskan:
  - Tech stack yang digunakan.
  - Cara instalasi dependency.
  - Cara setup `.env`.
  - Cara menjalankan migrasi/push database.
  - Cara menjalankan server dan mengecek endpoint health check.

## Batasan & Panduan Umum
- Gunakan `bun` secara konsisten untuk instalasi package dan menjalankan script (hindari mencampur dengan `npm` atau `yarn`).
- Jaga agar implementasi tetap minimalis dan idiomatis; hindari abstraksi berlebihan yang belum dibutuhkan.
- Pastikan tidak ada secret/password asli yang ikut ter-commit.
- Jika saat setup ada ketidakcocokan versi antar library, pilih versi stabil terbaru yang saling kompatibel.

## Kriteria Selesai (Acceptance Criteria)
- [ ] `bun install` berhasil tanpa error.
- [ ] Server dapat dijalankan menggunakan script dev di `package.json`.
- [ ] `GET /` mengembalikan respons sukses.
- [ ] `GET /health` berhasil memverifikasi koneksi ke MySQL.
- [ ] Schema/migrasi Drizzle berhasil diterapkan ke database MySQL.
- [ ] File `.env` tidak terlacak oleh Git, sedangkan `.env.example` dan `README.md` tersedia.
- [ ] `README.md` cukup jelas untuk diikuti developer baru menjalankan project dari nol.
