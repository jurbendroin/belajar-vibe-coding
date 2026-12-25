import { jsonResponse } from "../responses";
import { Elysia } from "elysia";
import { checkDbConnection } from "../db/index";

export const healthRoutes = new Elysia().get("/health", async ({ set }) => {
  const isDbConnected = await checkDbConnection();

  if (!isDbConnected) {
    set.status = 503;
    return { status: "error", database: "disconnected" };
  }

  return { status: "ok", database: "connected" };
}, {
  detail: {
    tags: ["Sistem"],
    summary: "Cek koneksi MySQL",
    description: "Menjalankan SELECT 1 untuk memeriksa koneksi database.",
    responses: {
      200: jsonResponse("Terhubung", { status: "ok", database: "connected" }),
      503: jsonResponse("Koneksi gagal", { status: "error", database: "disconnected" }),
    },
  },
});
