# Belajar Vibe Coding

Backend REST API untuk registrasi dan autentikasi pengguna. Pengguna dapat masuk dari beberapa perangkat, mengambil profil sendiri, dan keluar dari satu sesi tanpa memutus sesi lainnya. Aplikasi menyimpan akun dan sesi di MySQL.

## Persiapan proyek

Pasang [Bun](https://bun.sh/) dan jalankan server MySQL. Contoh perintah terminal di bawah menggunakan PowerShell dari direktori utama proyek.

1. Instal dependensi dan buat file konfigurasi jika belum ada.

   ```powershell
   bun install
   if (!(Test-Path .env)) { Copy-Item .env.example .env }
   ```

2. Jalankan SQL berikut di klien MySQL untuk membuat dua database kosong. Gunakan akun yang memiliki izin untuk membuat tabel dan membaca serta mengubah data di kedua database.

   ```sql
   CREATE DATABASE app_db CHARACTER SET utf8mb4;
   CREATE DATABASE app_db_test CHARACTER SET utf8mb4;
   ```

3. Sesuaikan `.env` dengan kredensial MySQL lokal. `DATABASE_URL` wajib diisi. Jika `PORT` tidak diatur, server memakai port 3000.

   ```dotenv
   PORT=3000
   DATABASE_URL=mysql://root:password@localhost:3306/app_db
   ```

4. Terapkan skema dari [src/db/schema.ts](src/db/schema.ts) ke database aplikasi.

   ```powershell
   bun run db:push
   ```

   **Catatan migrasi** — File [0000_daily_spirit.sql](drizzle/0000_daily_spirit.sql) hanya membuat tabel `users` tanpa kolom `password`. Menjalankan `db:migrate` saja belum menyiapkan autentikasi. Gunakan `db:push` untuk setup lokal pada database kosong.

## Menjalankan aplikasi

| Perintah | Fungsi |
| --- | --- |
| `bun run dev` | Menjalankan `src/index.ts` dan memuat ulang saat kode berubah |
| `bun run start` | Menjalankan `src/index.ts` tanpa pemantauan file |

Buka terminal kedua untuk memeriksa koneksi MySQL.

```powershell
Invoke-RestMethod http://localhost:3000/health
```

Jika koneksi berhasil, respons berisi `{"status":"ok","database":"connected"}`. Jika mendapat HTTP 503, periksa layanan MySQL, nama database, dan kredensial di `.env`. Pemeriksaan ini menjalankan `SELECT 1` sehingga tidak memeriksa kelengkapan tabel.

## Swagger UI

Buka [Swagger UI](http://localhost:3000/swagger) atau unduh [spesifikasi OpenAPI JSON](http://localhost:3000/swagger/json). Sesuaikan port dengan nilai `PORT`. Halaman dokumentasi dapat dibuka tanpa login.

**Execute mengirim permintaan sungguhan dan dapat mengubah data.** Gunakan database percobaan. Buka operasi yang diinginkan, klik **Try it out**, edit input, lalu klik **Execute**.

1. Daftarkan akun lewat `POST /api/users` dengan email baru.
2. Gunakan email dan password tadi di `POST /api/users/login`. Salin isi `data` tanpa tanda kutip.
3. Klik **Authorize**, tempel token saja tanpa awalan Bearer, lalu konfirmasi dan tutup dialog.
4. Jalankan `GET /api/users/current` untuk melihat profil.
5. Jalankan `DELETE /api/users/logout`. Permintaan profil dengan token yang sama sekarang menghasilkan 401. Bersihkan token di **Authorize ? Logout**.

## Referensi API

URL dasar lokal adalah `http://localhost:3000`. Kirim body POST sebagai JSON dengan header `Content-Type: application/json`. Untuk rute yang memerlukan sesi, gunakan `Authorization: Bearer <token>` dengan token dari properti `data` pada respons login.

| Metode dan rute | Input | Respons sukses |
| --- | --- | --- |
| `GET /` | Tanpa input | 200 · `{"message":"API is running"}` |
| `GET /health` | Tanpa input | 200 · `{"status":"ok","database":"connected"}` |
| `POST /api/users` | `name`, `email`, `password` | 201 · `{"data":"OK"}` |
| `POST /api/users/login` | `email`, `password` | 200 · `{"data":"<token>"}` |
| `GET /api/users/current` | Bearer token | 200 · `data` berisi `id`, `name`, `email`, dan `created_at` |
| `DELETE /api/users/logout` | Bearer token | 200 · `{"data":"OK"}` |

Semua field POST yang tercantum wajib berupa string. Panjang `name` dan `email` masing-masing 1–255 karakter. Aplikasi hanya memeriksa panjang email. Password harus berisi minimal satu karakter.

### Contoh dari registrasi hingga logout

Jalankan berurutan di terminal yang sama. Jika akun sudah terdaftar, lewati perintah registrasi dan gunakan kredensial akun tersebut.

```powershell
$base = 'http://localhost:3000/api/users'
$akun = @{ email = 'sari@example.com'; password = 'contoh-lokal-123' }
$daftar = @{ name = 'Sari'; email = $akun.email; password = $akun.password }
Invoke-RestMethod -Method Post -Uri $base -ContentType 'application/json' -Body ($daftar | ConvertTo-Json)

$login = Invoke-RestMethod -Method Post -Uri "$base/login" -ContentType 'application/json' -Body ($akun | ConvertTo-Json)
$headers = @{ Authorization = "Bearer $($login.data)" }
Invoke-RestMethod -Uri "$base/current" -Headers $headers | ConvertTo-Json
Invoke-RestMethod -Method Delete -Uri "$base/logout" -Headers $headers
```

Contoh respons profil sebelum logout

```json
{
  "data": {
    "id": 1,
    "name": "Sari",
    "email": "sari@example.com",
    "created_at": "2026-12-25T08:00:00.000Z"
  }
}
```

### Respons kesalahan

| HTTP | Kondisi | Respons atau pesan |
| --- | --- | --- |
| 400 | Email sudah digunakan saat registrasi | `{"error":"Email sudah terdaftar"}` |
| 400 atau 422 | JSON rusak atau field tidak sesuai skema | Kesalahan parsing atau validasi Elysia |
| 401 | Login gagal | `{"error":"Email atau password salah"}` |
| 401 | Token hilang, salah format, tidak dikenal, atau sudah logout | `{"error":"Unauthorized"}` |
| 500 | Kesalahan internal pada API pengguna | `{"error":"Terjadi kesalahan pada server"}` |
| 503 | MySQL tidak dapat dijangkau saat cek kesehatan | `{"status":"error","database":"disconnected"}` |

## Arsitektur dan struktur file

[src/app.ts](src/app.ts) merakit aplikasi Elysia dan [src/index.ts](src/index.ts) membuka port HTTP. Untuk permintaan pengguna, route memvalidasi input dan membaca header, service menjalankan logika akun serta sesi, lalu Drizzle mengakses MySQL melalui pool koneksi. Route mengubah hasil atau error dari service menjadi respons HTTP.

```text
src/
  app.ts                    Aplikasi Elysia dan konfigurasi Swagger UI
  responses.ts              Skema dan contoh respons OpenAPI
  index.ts                  Titik masuk dev dan start
  routes/
    health.ts               Pemeriksaan koneksi database
    users-route.ts          Rute HTTP dan validasi pengguna
  services/
    users-service.ts        Registrasi, login, profil, dan logout
  db/
    index.ts                Pool mysql2, objek Drizzle, dan cek koneksi
    schema.ts               Definisi tabel users dan sessions
  server.ts                 Server terpisah untuk server.test.ts
  db.ts                     Koneksi server terpisah melalui MYSQL_*
  schema.ts                 Skema users untuk server terpisah
tests/
  swagger.test.ts           Tes Swagger UI dan spesifikasi OpenAPI
  server.test.ts            Tes halaman utama dan kesehatan server terpisah
  users.test.ts             Tes integrasi rute pengguna dengan MySQL
drizzle/
  0000_daily_spirit.sql     Migrasi awal
  meta/                     Snapshot dan riwayat migrasi Drizzle
drizzle.config.ts           Lokasi skema, output migrasi, dan koneksi CLI
.env.example                Contoh konfigurasi lokal
package.json                Skrip dan daftar dependensi
bun.lock                    Versi dependensi yang terkunci
tsconfig.json               Konfigurasi TypeScript
```

Nama file fitur menggunakan huruf kecil dengan tanda hubung, misalnya `users-route.ts` dan `users-service.ts`. Rute kesehatan berada di `health.ts`. File tes mengikuti pola `<nama>.test.ts`. Properti TypeScript seperti `userId` dan `createdAt` dipetakan ke kolom SQL `user_id` dan `created_at`.

**Perbedaan server** — [src/server.ts](src/server.ts) memiliki pesan sambutan berbeda, mengembalikan timestamp pada `/health`, dan mendefinisikan `GET /users/`. Rute daftar pengguna tersebut hanya ada di server terpisah. Referensi API di atas mengikuti `src/index.ts`.

## Skema database

Semua kolom pada [skema utama](src/db/schema.ts) wajib terisi (`NOT NULL`). Satu pengguna dapat memiliki nol atau banyak sesi. Menghapus pengguna otomatis menghapus semua sesinya melalui `ON DELETE CASCADE`.

| Tabel | Kolom | Tipe MySQL | Aturan dan isi |
| --- | --- | --- | --- |
| users | id | INT | Primary key, auto-increment |
| users | name | VARCHAR(255) | Nama pengguna |
| users | email | VARCHAR(255) | Unik, digunakan untuk login |
| users | password | VARCHAR(255) | Hash bcrypt dari `Bun.password.hash` |
| users | created_at | TIMESTAMP | Waktu pembuatan akun, default `NOW()` |
| sessions | id | INT | Primary key, auto-increment |
| sessions | token | VARCHAR(255) | Unik, dibuat dengan `crypto.randomUUID()` |
| sessions | user_id | INT | Foreign key ke `users.id` |
| sessions | created_at | TIMESTAMP | Waktu login, default `NOW()` |

Setiap login berhasil membuat baris sesi baru. Saat ini sesi tidak memiliki batas waktu otomatis. Logout menghapus baris dengan token yang dikirim. Permintaan berikutnya menggunakan token tersebut akan mendapat HTTP 401.

Untuk mengelola skema, `bun run db:generate` membuat file migrasi dari perubahan skema, `bun run db:migrate` menerapkan migrasi yang tersedia, dan `bun run db:studio` membuka Drizzle Studio.

## Teknologi dan library

| Komponen | Peran |
| --- | --- |
| TypeScript dan `@types/bun` | Tipe data aplikasi dan deklarasi API Bun |
| Bun | Runtime, pengelola paket, mode watch, hashing dan verifikasi password |
| `bun:test` | Test runner dan assertion bawaan Bun |
| `@elysia/openapi` | Menghasilkan spesifikasi OpenAPI dan Swagger UI |
| `elysia` | Server HTTP, routing, dan validasi body dengan `t.Object` |
| `drizzle-orm` | Definisi tabel dan query SQL bertipe |
| `mysql2` | Driver MySQL dengan API Promise dan pool koneksi |
| MySQL | Penyimpanan akun dan sesi |
| `drizzle-kit` | CLI untuk sinkronisasi skema, migrasi, dan Drizzle Studio |

## Menjalankan tes

> **Peringatan** — Sebelum setiap kasus, `tests/users.test.ts` menghapus seluruh isi tabel `sessions` dan `users` pada `DATABASE_URL` aktif. Gunakan database khusus tes yang boleh dikosongkan. Jangan menjalankan `bun test` dengan koneksi ke database aplikasi.

Gunakan `app_db_test` yang dibuat saat setup. Sesuaikan kredensial pada URL di bawah. Blok PowerShell ini mengarahkan Drizzle dan Bun ke database tes, lalu mengembalikan konfigurasi terminal setelah selesai. File `.env` tetap sama.

```powershell
$sebelumnya = $env:DATABASE_URL
try {
    $env:DATABASE_URL = 'mysql://root:password@localhost:3306/app_db_test'
    bun run db:push
    if ($LASTEXITCODE -ne 0) { throw 'Gagal menyiapkan database tes' }
    bun test ./tests
} finally {
    $env:DATABASE_URL = $sebelumnya
}
```

Server HTTP tidak perlu dijalankan karena tes memanggil `app.handle()` langsung. Untuk menjalankan satu file, ganti baris `bun test ./tests` di dalam blok di atas dengan salah satu perintah berikut.

| Perintah | Cakupan |
| --- | --- |
| `bun test ./tests/users.test.ts` | Registrasi, validasi, hash password, login, beberapa sesi, profil, token tidak valid, dan logout |
| `bun test ./tests/swagger.test.ts` | Swagger UI dan kontrak enam operasi tanpa membuka port |
| `bun test ./tests/server.test.ts` | Pesan sambutan dan timestamp dari `src/server.ts` |

Tes server belum memeriksa koneksi MySQL pada `/health` di aplikasi utama. Gunakan pemeriksaan HTTP pada bagian [Menjalankan aplikasi](#menjalankan-aplikasi) untuk memverifikasinya.
