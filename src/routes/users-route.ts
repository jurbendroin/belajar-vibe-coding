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
  if (!authorization || !authorization.startsWith("Bearer ")) {
    return null;
  }
  const token = authorization.slice("Bearer ".length).trim();
  return token || null;
}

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
    body: t.Object({
      name: t.String({ minLength: 1 }),
      email: t.String({ minLength: 1 }),
      password: t.String({ minLength: 1 }),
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
      body: t.Object({
        email: t.String({ minLength: 1 }),
        password: t.String({ minLength: 1 }),
      }),
    },
  )
  .get("/api/users/current", async ({ headers, set }) => {
    const token = extractBearerToken(headers.authorization);
    if (!token) {
      set.status = 401;
      return { error: "Unauthorized" };
    }

    try {
      const user = await getCurrentUser(token);
      set.status = 200;
      return { data: user };
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        set.status = 401;
        return { error: "Unauthorized" };
      }

      set.status = 500;
      return { error: "Terjadi kesalahan pada server" };
    }
  })
  .delete("/api/users/logout", async ({ headers, set }) => {
    const token = extractBearerToken(headers.authorization);
    if (!token) {
      set.status = 401;
      return { error: "Unauthorized" };
    }

    try {
      await logoutUser(token);
      set.status = 200;
      return { data: "OK" };
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        set.status = 401;
        return { error: "Unauthorized" };
      }

      set.status = 500;
      return { error: "Terjadi kesalahan pada server" };
    }
  });
