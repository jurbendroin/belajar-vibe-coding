# belajar-vibe-coding

Backend API menggunakan **Bun**, **ElysiaJS**, **Drizzle ORM**, dan **MySQL**.

## Tech Stack
- **Runtime & Package Manager:** Bun
- **Web Framework:** ElysiaJS
- **ORM & Migrasi:** Drizzle ORM & Drizzle Kit
- **Database:** MySQL (`mysql2`)

## Prasyarat
- [Bun](https://bun.sh) sudah terinstal.
- Server MySQL sudah berjalan dan memiliki database kosong (misalnya `app_db`).

## Setup & Menjalankan Project

1. **Instal dependency**
   ```bash
   bun install
   ```

2. **Konfigurasi environment**
   Salin `.env.example` menjadi `.env`, lalu sesuaikan nilai `PORT` dan `DATABASE_URL`:
   ```bash
   cp .env.example .env
   ```

3. **Generate / terapkan schema database**
   ```bash
   bun run db:push
   ```
   *(Atau gunakan `bun run db:generate` lalu `bun run db:migrate` untuk workflow berbasis file migrasi.)*

4. **Jalankan server**
   - Development (auto-reload):
     ```bash
     bun run dev
     ```
   - Production:
     ```bash
     bun run start
     ```

## Endpoint Tersedia
- `GET /` — Cek apakah API aktif.
- `GET /health` — Cek status server dan koneksi ke database MySQL.

## Menjalankan Test
```bash
bun test
```
> **Peringatan:** Test pada `tests/users.test.ts` membersihkan isi tabel `sessions` dan `users` pada `DATABASE_URL` sebelum setiap skenario. Gunakan database khusus test/development agar data penting tidak terhapus.
