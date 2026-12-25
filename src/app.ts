import { jsonResponse } from "./responses";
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
  .get("/", () => ({ message: "API is running" }), {
    detail: {
      tags: ["Sistem"],
      summary: "Cek server",
      description: "Memastikan aplikasi menerima permintaan HTTP.",
      responses: { 200: jsonResponse("Server aktif", { message: "API is running" }) },
    },
  })
  .use(healthRoutes)
  .use(usersRoutes);
