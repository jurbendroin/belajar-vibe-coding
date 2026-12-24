import { Elysia, t } from "elysia";
import { EmailAlreadyExistsError, registerUser } from "../services/users-service";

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
);
