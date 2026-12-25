import { jsonResponse, profileResponse } from "../responses";
import { Elysia, t } from "elysia";
import {
  EmailAlreadyExistsError,
  getCurrentUser,
  InvalidCredentialsError,
  loginUser,
  logoutUser,
  registerUser,
  UnauthorizedError,
} from "../services/users-service";

function extractBearerToken(authorization?: string): string | null {
  if (!authorization) {
    return null;
  }
  const match = authorization.trim().match(/^Bearer\s+(\S+)$/i);
  return match?.[1] ?? null;
}

async function withAuthenticatedToken<T>(
  authorization: string | undefined,
  set: { status?: number | string },
  handler: (token: string) => Promise<T>,
): Promise<{ data: T } | { error: string }> {
  const token = extractBearerToken(authorization);
  if (!token) {
    set.status = 401;
    return { error: "Unauthorized" };
  }

  try {
    const data = await handler(token);
    set.status = 200;
    return { data };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      set.status = 401;
      return { error: "Unauthorized" };
    }

    console.error(error);
    set.status = 500;
    return { error: "Terjadi kesalahan pada server" };
  }
}

const serverError = jsonResponse("Kesalahan internal", { error: "Terjadi kesalahan pada server" });
const sessionErrors = {
  401: jsonResponse("Token tidak ada atau tidak valid", { error: "Unauthorized" }),
  500: serverError,
};
const invalidBody = jsonResponse("Body tidak memenuhi skema", {
  type: "validation", on: "body", message: "Expected string",
});
const badJson = {
  description: "JSON rusak",
  content: { "text/plain": { schema: { type: "string" as const }, example: "Bad Request" } },
};

export const usersRoutes = new Elysia().post(
  "/api/users",
  async ({ body, set }) => {
    try {
      await registerUser(body);
      set.status = 201;
      return { data: "OK" };
    } catch (error) {
      const isDuplicate =
        error instanceof EmailAlreadyExistsError ||
        (typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "ER_DUP_ENTRY");

      if (isDuplicate) {
        set.status = 400;
        return { error: "Email sudah terdaftar" };
      }

      set.status = 500;
      return { error: "Terjadi kesalahan pada server" };
    }
  },
  {
    detail: {
      tags: ["Pengguna"],
      summary: "Daftarkan akun",
      description: "Gunakan email yang belum terdaftar. Login setelah berhasil membuat akun.",
      responses: {
        201: jsonResponse("Akun berhasil dibuat", { data: "OK" }),
        400: {
          description: "JSON rusak atau email sudah terdaftar",
          content: {
            ...badJson.content,
            ...jsonResponse("Email duplikat", { error: "Email sudah terdaftar" }).content,
          },
        },
        422: invalidBody,
        500: serverError,
      },
    },
    body: t.Object({
      name: t.String({ example: "Sari", minLength: 1, maxLength: 255 }),
      email: t.String({ example: "sari@example.com", minLength: 1, maxLength: 255 }),
      password: t.String({ example: "contoh-lokal-123", minLength: 1 }),
    }),
  },
)
  .post(
    "/api/users/login",
    async ({ body, set }) => {
      try {
        const token = await loginUser(body);
        set.status = 200;
        return { data: token };
      } catch (error) {
        if (error instanceof InvalidCredentialsError) {
          set.status = 401;
          return { error: "Email atau password salah" };
        }

        set.status = 500;
        return { error: "Terjadi kesalahan pada server" };
      }
    },
    {
      detail: {
        tags: ["Pengguna"],
        summary: "Buat sesi baru",
        description: "Setiap login membuat token UUID di tabel sessions. Salin nilai data ke Authorize tanpa awalan Bearer.",
        responses: {
          200: jsonResponse("Token sesi", { data: "00000000-0000-4000-8000-000000000001" }),
          400: badJson,
          401: jsonResponse("Login gagal", { error: "Email atau password salah" }),
          422: invalidBody,
          500: serverError,
        },
      },
      body: t.Object({
        email: t.String({ example: "sari@example.com", minLength: 1, maxLength: 255 }),
        password: t.String({ example: "contoh-lokal-123", minLength: 1 }),
      }),
    },
  )
  .get("/api/users/current", ({ headers, set }) =>
    withAuthenticatedToken(headers.authorization, set, getCurrentUser),
    {
      detail: {
        tags: ["Pengguna"],
        summary: "Ambil profil sendiri",
        description: "Mengambil profil pemilik token sesi tanpa hash password.",
        security: [{ bearerAuth: [] }],
        responses: {
          200: profileResponse,
          ...sessionErrors,
        },
      },
    },
  )
  .delete("/api/users/logout", ({ headers, set }) =>
    withAuthenticatedToken(headers.authorization, set, async (token) => {
      await logoutUser(token);
      return "OK";
    }),
    {
      detail: {
        tags: ["Pengguna"],
        summary: "Akhiri sesi aktif",
        description: "Menghapus sesi untuk token yang dikirim. Sesi lainnya tetap aktif.",
        security: [{ bearerAuth: [] }],
        responses: {
          200: jsonResponse("Sesi diakhiri", { data: "OK" }),
          ...sessionErrors,
        },
      },
    },
  );
