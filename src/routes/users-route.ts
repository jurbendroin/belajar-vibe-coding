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
      name: t.String({ minLength: 1, maxLength: 255 }),
      email: t.String({ minLength: 1, maxLength: 255 }),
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
        email: t.String({ minLength: 1, maxLength: 255 }),
        password: t.String({ minLength: 1 }),
      }),
    },
  )
  .get("/api/users/current", ({ headers, set }) =>
    withAuthenticatedToken(headers.authorization, set, getCurrentUser),
  )
  .delete("/api/users/logout", ({ headers, set }) =>
    withAuthenticatedToken(headers.authorization, set, async (token) => {
      await logoutUser(token);
      return "OK";
    }),
  );
