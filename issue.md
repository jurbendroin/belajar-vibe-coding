# Fitur Swagger UI untuk mencoba API dari browser

## Tujuan pengguna

Sebagai pengembang yang baru memakai API ini, saya ingin membuka satu halaman, melihat format permintaan dan respons, lalu mencoba registrasi, login, membaca profil, dan logout tanpa menulis kode klien.

| Alamat yang akan dibuat | Hasil yang diharapkan |
| --- | --- |
| `GET /swagger` | HTTP 200, halaman Swagger UI dengan tombol **Try it out** dan **Authorize** |
| `GET /swagger/json` | HTTP 200, dokumen OpenAPI berbentuk JSON yang dipakai halaman tersebut dan dapat diimpor ke klien API |

Kedua alamat dapat dibuka tanpa login. Contoh lokal memakai `http://localhost:3000`. Jika `PORT` berbeda, gunakan port server yang sedang berjalan. Permintaan dari Swagger UI harus menuju server tempat halaman dibuka.

> **Batas pekerjaan** — Tambahkan dokumentasi dan tesnya. Pertahankan URL, validasi, status HTTP, format respons, dan autentikasi yang ada. Tidak diperlukan perubahan service, skema database, migrasi, atau frontend terpisah.

## 1. Kenali aplikasi yang akan didokumentasikan

- [ ] Baca [package.json](package.json) dan [src/index.ts](src/index.ts). Perintah `bun run dev` dan `bun run start` menjalankan `src/index.ts`.
- [ ] Ikuti pendaftaran rute di [health.ts](src/routes/health.ts) dan [users-route.ts](src/routes/users-route.ts). Periksa [users-service.ts](src/services/users-service.ts) untuk memahami isi profil dan siklus hidup token.
- [ ] Siapkan dependensi dengan `bun install` dan konfigurasi `.env` sesuai [README](README.md). Gunakan database lokal khusus percobaan. Pastikan `bun run dev` menghasilkan `{"message":"API is running"}` di `GET /`. Hentikan server dengan Ctrl+C sebelum melanjutkan.

**Hindari salah memilih server.** [src/server.ts](src/server.ts) dipakai oleh `tests/server.test.ts` dan memiliki rute berbeda. Biarkan file itu tetap seperti semula. Jangan memasukkan `GET /users/` atau respons health berisi `timestamp` ke Swagger.

## 2. Pasang plugin dan siapkan aplikasi yang bisa diuji

- [ ] Jalankan perintah berikut dari direktori utama. Plugin dipakai saat server berjalan sehingga masuk ke `dependencies`. Sertakan perubahan `package.json` dan `bun.lock`.

```powershell
bun add @elysia/openapi@1.4.17
```

Versi ini mendukung Elysia 1.4.34 yang tercatat di `bun.lock`. [Plugin OpenAPI Elysia](https://elysiajs.com/plugins/openapi) menghasilkan spesifikasi dari rute. Swagger UI menampilkan spesifikasi itu di browser. Pilih provider secara eksplisit karena tampilan bawaan adalah Scalar. [Plugin Swagger lama](https://elysiajs.com/plugins/swagger) sudah tidak dipelihara.

- [ ] Buat `src/app.ts`. Pindahkan pembuatan instance Elysia, rute `/`, dan kedua pemanggilan `.use(...Routes)` dari `src/index.ts` ke sana. Ekspor `app` tanpa memanggil `.listen()`. Gunakan satu instance yang sama untuk server dan tes dokumentasi.
- [ ] Di `src/index.ts`, impor `app` dari `./app`. Pertahankan pembacaan `PORT`, `app.listen(port)`, log alamat server, dan ekspor tipe `App`. Hapus pendaftaran rute yang sudah dipindah.
- [ ] Di `src/app.ts`, daftarkan plugin sebelum rute aplikasi. Gunakan konfigurasi awal berikut. Tambahkan metadata rute di tahap berikutnya.

```ts
import { openapi } from "@elysia/openapi";
import { Elysia } from "elysia";
import { healthRoutes } from "./routes/health";
import { usersRoutes } from "./routes/users-route";

export const app = new Elysia()
  .use(openapi({
    provider: "swagger-ui",
    path: "/swagger",
    specPath: "/swagger/json",
    documentation: {
      info: {
        title: "Belajar Vibe Coding API",
        version: "1.0.0",
        description: "Daftar, login, lalu masukkan nilai data dari respons login ke Authorize.",
      },
      tags: [
        { name: "Sistem", description: "Status aplikasi dan koneksi MySQL" },
        { name: "Pengguna", description: "Akun dan sesi pengguna" },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
            description: "Tempel token sesi saja, tanpa awalan Bearer.",
          },
        },
      },
    },
  }))
  .get("/", () => ({ message: "API is running" }))
  .use(healthRoutes)
  .use(usersRoutes);
```

**Periksa hasil tahap ini.** Jalankan `bun run dev`. Buka [Swagger UI lokal](http://localhost:3000/swagger) dan [JSON lokal](http://localhost:3000/swagger/json). Pastikan tampilan Swagger muncul, JSON memiliki `openapi`, `info`, dan `paths`, serta server hanya membuka satu port. Jangan menetapkan alamat localhost di `documentation.servers` agar URL tetap benar saat host atau port berubah.

## 3. Dokumentasikan enam operasi

- [ ] Tambahkan opsi `detail` pada argumen ketiga setiap `.get()`, `.post()`, dan `.delete()`. Untuk kedua POST, tambahkan `detail` **sejajar dengan** `body` dalam objek opsi yang sudah ada. Pertahankan `t.Object` beserta aturan validasinya.
- [ ] Isi `tags`, `summary`, dan `description` dalam bahasa Indonesia. Gunakan tabel berikut sebagai daftar pemeriksaan. Semua kode di kolom terakhir perlu muncul di bagian **Responses**.

| File | Operasi | Tag dan ringkasan | Sukses dan contoh JSON | Error |
| --- | --- | --- | --- | --- |
| `src/app.ts` | `GET /` | Sistem · Cek server | 200 `{"message":"API is running"}` | — |
| `src/routes/health.ts` | `GET /health` | Sistem · Cek koneksi MySQL | 200 `{"status":"ok","database":"connected"}` | 503 |
| `src/routes/users-route.ts` | `POST /api/users` | Pengguna · Daftarkan akun | 201 `{"data":"OK"}` | 400, 422, 500 |
| `src/routes/users-route.ts` | `POST /api/users/login` | Pengguna · Buat sesi baru | 200 `{"data":"00000000-0000-4000-8000-000000000001"}` | 400, 401, 422, 500 |
| `src/routes/users-route.ts` | `GET /api/users/current` | Pengguna · Ambil profil sendiri | 200 `{"data":{"id":1,"name":"Sari","email":"sari@example.com","created_at":"2026-01-01T00:00:00.000Z"}}` | 401, 500 |
| `src/routes/users-route.ts` | `DELETE /api/users/logout` | Pengguna · Akhiri sesi aktif | 200 `{"data":"OK"}` | 401, 500 |

### Body permintaan

- [ ] Sediakan contoh yang dapat langsung diedit melalui **Try it out**. Gunakan nilai contoh pada skema field yang ada. Periksa hasil akhirnya di `requestBody.content["application/json"]`. Jangan membuat skema validasi kedua.

| Operasi | Contoh body JSON |
| --- | --- |
| Registrasi | `{"name":"Sari","email":"sari@example.com","password":"contoh-lokal-123"}` |
| Login | `{"email":"sari@example.com","password":"contoh-lokal-123"}` |

Semua field pada masing-masing contoh wajib diisi. `name` dan `email` bertipe string dengan panjang 1–255 karakter. `password` minimal satu karakter. Jangan menambah validasi format email atau batas panjang password dalam pekerjaan ini.

### Respons dan pesan kesalahan

- [ ] Gunakan `detail.responses` untuk menjelaskan status, skema, dan contoh tanpa mengubah validasi respons saat aplikasi berjalan. Setiap status memiliki `description`. Untuk JSON gunakan `content["application/json"]` dengan `schema` dan `example`. Berikut contoh satu entri untuk registrasi.

```ts
"201": {
  description: "Akun berhasil dibuat",
  content: {
    "application/json": {
      schema: {
        type: "object",
        required: ["data"],
        properties: { data: { type: "string", enum: ["OK"] } },
      },
      example: { data: "OK" },
    },
  },
}
```

- [ ] Pastikan registrasi menampilkan sukses **201**. Periksa JSON hasil plugin untuk memastikan tidak ada sukses 200 tambahan pada registrasi. Gunakan `integer` untuk ID profil dan `string` dengan `format: "date-time"` untuk `created_at`. Profil hanya memuat empat field pada tabel.
- [ ] Lengkapi respons error berdasarkan kondisi berikut. Untuk status yang punya beberapa bentuk respons, jelaskan tiap penyebab pada status yang sama. Hindari dua properti dengan kunci `400` yang saling menimpa.

| Status | Kondisi | Contoh atau panduan |
| --- | --- | --- |
| 400 | Email sudah terdaftar | `{"error":"Email sudah terdaftar"}` |
| 400 / 422 | JSON rusak atau input tidak lolos validasi pada POST | Periksa respons Elysia dengan JSON rusak dan body `{}`. Gunakan contoh yang sudah dibersihkan dari data sensitif. Formatnya bisa berbeda dari error aplikasi. |
| 401 | Login gagal | `{"error":"Email atau password salah"}` |
| 401 | Profil atau logout tanpa sesi valid | `{"error":"Unauthorized"}` |
| 500 | Kesalahan internal pada rute pengguna | `{"error":"Terjadi kesalahan pada server"}` |
| 503 | Koneksi MySQL gagal saat cek kesehatan | `{"status":"error","database":"disconnected"}` |

## 4. Aktifkan Authorize untuk profil dan logout

- [ ] Tambahkan `security` hanya di `detail` milik profil dan logout. Nama `bearerAuth` harus sama persis dengan nama di `components.securitySchemes`. Contoh untuk profil, dilengkapi dengan `responses` dari tahap 3.

```ts
detail: {
  tags: ["Pengguna"],
  summary: "Ambil profil sendiri",
  description: "Memerlukan token sesi dari POST /api/users/login.",
  security: [{ bearerAuth: [] }],
}
```

- [ ] Biarkan empat operasi lainnya publik. Jangan menambahkan `security` global, parameter manual `Authorization`, atau validasi header baru. Pertahankan respons 401 dari handler saat token tidak ada.
- [ ] Jelaskan bahwa token sesi berupa UUID yang tersimpan di tabel `sessions`. Setiap login membuat sesi baru. Logout hanya menghapus sesi yang dikirim. Jangan memberi label JWT atau menetapkan masa berlaku yang tidak ada di kode.
- [ ] Pastikan Swagger UI mengirim satu header `Authorization: Bearer <token>`. Jangan menyimpan token asli di contoh, konfigurasi, tangkapan layar, atau repositori. Biarkan penyimpanan otorisasi lintas pemuatan halaman dinonaktifkan.

## 5. Tambahkan tes otomatis

Buat `tests/swagger.test.ts` dengan `bun:test`. Impor aplikasi dari `../src/app` agar tes memakai konfigurasi yang sama tanpa membuka port. Variabel `DATABASE_URL` harus tersedia saat modul database diimpor. Tes dokumentasi cukup memanggil dua URL dokumentasi tanpa mengubah isi tabel.

```ts
import { expect, it } from "bun:test";
import { app } from "../src/app";

it("menyediakan spesifikasi OpenAPI", async () => {
  const res = await app.handle(new Request("http://localhost/swagger/json"));
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toContain("application/json");
  const spec = await res.json();
  expect(spec).toHaveProperty("paths./health.get");
});
```

Lengkapi contoh tersebut dengan pengujian berikut.

- [ ] `GET /swagger` menghasilkan 200, `text/html`, dan penanda Swagger UI seperti `swagger-ui`. Hindari membandingkan seluruh HTML yang dapat berubah saat plugin diperbarui.
- [ ] JSON memuat versi OpenAPI, judul, versi API, serta keenam pasangan path dan metode pada tabel. Gunakan nama metode huruf kecil seperti `spec.paths["/api/users"].post`. Pastikan rute dokumentasi sendiri dan `/users/` tidak muncul sebagai operasi bisnis.
- [ ] Periksa ringkasan, tag, kode sukses dan error tiap operasi. Periksa field wajib kedua POST, status 201 untuk registrasi, 503 untuk health, serta ketiadaan `password` dalam skema dan contoh respons profil.
- [ ] Pastikan skema `bearerAuth` bertipe `http` dengan `scheme: "bearer"`. Hanya profil dan logout yang mensyaratkannya. Pastikan empat operasi publik tidak mewarisi kewajiban login.
- [ ] Jalankan tes baru dan pemeriksaan TypeScript dari direktori utama.

```powershell
bun test ./tests/swagger.test.ts
bunx tsc --noEmit
```

> **Perhatian sebelum menjalankan semua tes** — `tests/users.test.ts` menghapus seluruh baris tabel `sessions` dan `users` sebelum setiap skenario. Ikuti blok PowerShell di [README bagian Menjalankan tes](README.md#menjalankan-tes) untuk mengarahkan `DATABASE_URL` ke database khusus tes, menjalankan `db:push`, lalu `bun test ./tests`. Jangan menggunakan database berisi data penting.

## 6. Uji alur pengguna di browser

Jalankan `bun run dev` dengan database percobaan yang sudah disiapkan. **Execute** mengirim permintaan sungguhan. Pilih alamat email baru setiap kali mengulang registrasi.

| Langkah | Tindakan di Swagger UI | Hasil yang diharapkan |
| --- | --- | --- |
| 1 | Buka `/swagger` tanpa login. Buka grup Sistem dan jalankan `GET /health` melalui **Try it out → Execute**. | UI menampilkan dua grup. Jika MySQL tersedia, status 200 dan `database: "connected"`. |
| 2 | Jalankan `GET /api/users/current` tanpa token. | 401, `Unauthorized`. |
| 3 | Jalankan registrasi dengan contoh body, lalu ulangi dengan email yang sama. | Pertama 201, berikutnya 400 dengan pesan email sudah terdaftar. |
| 4 | Login dengan email dan password tadi. | 200. Salin hanya nilai `data` tanpa tanda kutip. |
| 5 | Klik **Authorize**, tempel token tanpa awalan `Bearer`, konfirmasi, lalu tutup dialog. Jalankan permintaan profil. | 200. Profil sesuai akun dan tidak memuat password. |
| 6 | Jalankan `DELETE /api/users/logout` lalu ulangi permintaan profil dengan token yang sama. | Logout 200, profil berikutnya 401. |
| 7 | Bersihkan token melalui **Authorize → Logout**. | Swagger UI berhenti mengirim token. Tombol ini hanya membersihkan kredensial di UI. |

Jika halaman kosong, periksa apakah `/swagger/json` mengembalikan JSON dan apakah browser berhasil memuat JavaScript serta CSS Swagger UI. Jika profil selalu 401, periksa nama skema dan kemungkinan awalan `Bearer` terkirim dua kali.

## 7. Perbarui README dan periksa hasil akhir

- [ ] Tambahkan bagian **Swagger UI** di [README.md](README.md) setelah cara menjalankan aplikasi. Cantumkan kedua URL, penyesuaian `PORT`, dan urutan registrasi → login → Authorize → profil → logout. Ingatkan pengguna bahwa **Execute** dapat mengubah data.
- [ ] Perbarui struktur file untuk `src/app.ts` dan `tests/swagger.test.ts`, daftar dependensi, serta cara menjalankan tes dokumentasi.
- [ ] Tinjau `git status --short`, `git diff`, dan `git diff --check`. Pastikan file baru ikut disertakan dan tidak ada kredensial atau perubahan database.

**Kriteria selesai** — Pengguna baru bisa mengikuti README dan menyelesaikan alur tahap 6 dari browser. JSON dan UI menampilkan kontrak enam operasi yang sama. Tes lama dan baru lulus, pemeriksaan TypeScript selesai tanpa error, dan perilaku API yang sudah ada tetap sama. Sertakan hasil pemeriksaan dan pengujian manual dalam deskripsi PR.
