import { beforeEach, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import { Elysia } from "elysia";
import { db } from "../src/db/index";
import { sessions, users } from "../src/db/schema";
import { usersRoutes } from "../src/routes/users-route";

const app = new Elysia().use(usersRoutes);

async function registerTestUser(
  name = "Eko",
  email = "eko@localhost",
  password = "rahasia",
) {
  return app.handle(
    new Request("http://localhost/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    }),
  );
}

async function loginTestUser(email = "eko@localhost", password = "rahasia") {
  const res = await app.handle(
    new Request("http://localhost/api/users/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }),
  );
  const body = (await res.json()) as { data?: string; error?: string };
  return { res, body };
}

describe("Users API", () => {
  beforeEach(async () => {
    await db.delete(sessions);
    await db.delete(users);
  });

  describe("POST /api/users", () => {
    it("registers a new user and stores bcrypt-hashed password", async () => {
      const res = await registerTestUser();
      expect(res.status).toBe(201);
      expect(await res.json()).toEqual({ data: "OK" });

      const rows = await db
        .select()
        .from(users)
        .where(eq(users.email, "eko@localhost"));
      expect(rows.length).toBe(1);
      expect(rows[0]!.password).not.toBe("rahasia");
      expect(rows[0]!.password.startsWith("$2")).toBe(true);
    });

    it("registers successfully at exact 255-character limit for name and email", async () => {
      const name255 = "a".repeat(255);
      const email255 = `${"b".repeat(245)}@localhost`;
      const res = await registerTestUser(name255, email255, "rahasia");
      expect(res.status).toBe(201);
      expect(await res.json()).toEqual({ data: "OK" });
    });

    it("fails when email is already registered", async () => {
      await registerTestUser();
      const dupRes = await registerTestUser();
      expect(dupRes.status).toBe(400);
      expect(await dupRes.json()).toEqual({ error: "Email sudah terdaftar" });
    });

    it("fails when name, email, or password is empty or missing", async () => {
      const cases = [
        { name: "", email: "eko@localhost", password: "rahasia" },
        { email: "eko@localhost", password: "rahasia" },
        { name: "Eko", email: "", password: "rahasia" },
        { name: "Eko", password: "rahasia" },
        { name: "Eko", email: "eko@localhost", password: "" },
        { name: "Eko", email: "eko@localhost" },
        {},
      ];

      for (const payload of cases) {
        const res = await app.handle(
          new Request("http://localhost/api/users", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }),
        );
        expect([400, 422]).toContain(res.status);
      }
    });

    it("fails when body is invalid JSON", async () => {
      const res = await app.handle(
        new Request("http://localhost/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{invalid-json",
        }),
      );
      expect([400, 422]).toContain(res.status);
    });

    it("fails when name or email exceeds 255 characters", async () => {
      const longNameRes = await registerTestUser("a".repeat(256), "eko@localhost", "rahasia");
      expect([400, 422]).toContain(longNameRes.status);

      const longEmailRes = await registerTestUser("Eko", `${"a".repeat(246)}@localhost`, "rahasia");
      expect([400, 422]).toContain(longEmailRes.status);
    });
  });

  describe("POST /api/users/login", () => {
    it("logs in successfully, stores session, and supports multiple sessions", async () => {
      await registerTestUser();

      const first = await loginTestUser();
      expect(first.res.status).toBe(200);
      expect(typeof first.body.data).toBe("string");

      const second = await loginTestUser();
      expect(second.res.status).toBe(200);
      expect(typeof second.body.data).toBe("string");
      expect(second.body.data).not.toBe(first.body.data);

      const allSessions = await db.select().from(sessions);
      expect(allSessions.length).toBe(2);
    });

    it("fails when email is not registered", async () => {
      const { res, body } = await loginTestUser("unknown@localhost", "rahasia");
      expect(res.status).toBe(401);
      expect(body).toEqual({ error: "Email atau password salah" });
    });

    it("fails when password is incorrect", async () => {
      await registerTestUser();
      const { res, body } = await loginTestUser("eko@localhost", "salah");
      expect(res.status).toBe(401);
      expect(body).toEqual({ error: "Email atau password salah" });
    });

    it("fails when email or password is empty, missing, or email exceeds 255 chars", async () => {
      const cases = [
        { email: "", password: "rahasia" },
        { password: "rahasia" },
        { email: "eko@localhost", password: "" },
        { email: "eko@localhost" },
        { email: `${"a".repeat(246)}@localhost`, password: "rahasia" },
        {},
      ];

      for (const payload of cases) {
        const res = await app.handle(
          new Request("http://localhost/api/users/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }),
        );
        expect([400, 422]).toContain(res.status);
      }
    });

    it("fails when body is invalid JSON", async () => {
      const res = await app.handle(
        new Request("http://localhost/api/users/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{invalid-json",
        }),
      );
      expect([400, 422]).toContain(res.status);
    });
  });

  describe("GET /api/users/current", () => {
    it("returns current user without password and supports case-insensitive bearer", async () => {
      await registerTestUser();
      const { body } = await loginTestUser();
      const token = body.data!;

      const res = await app.handle(
        new Request("http://localhost/api/users/current", {
          headers: { Authorization: `bearer ${token}` },
        }),
      );
      expect(res.status).toBe(200);
      const json = (await res.json()) as { data: Record<string, unknown> };
      expect(json.data.name).toBe("Eko");
      expect(json.data.email).toBe("eko@localhost");
      expect(json.data.created_at).toBeDefined();
      expect(json.data.password).toBeUndefined();
    });

    it("fails without Authorization header, with bad format, or with unknown token", async () => {
      const headersList = [
        undefined,
        "invalid-format",
        "Bearer ",
        "Bearer bad token",
        "Bearer 00000000-0000-0000-0000-000000000000",
      ];

      for (const auth of headersList) {
        const res = await app.handle(
          new Request("http://localhost/api/users/current", {
            headers: auth ? { Authorization: auth } : undefined,
          }),
        );
        expect(res.status).toBe(401);
        expect(await res.json()).toEqual({ error: "Unauthorized" });
      }
    });

    it("fails with a token that has been logged out", async () => {
      await registerTestUser();
      const { body } = await loginTestUser();
      const token = body.data!;

      await app.handle(
        new Request("http://localhost/api/users/logout", {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }),
      );

      const res = await app.handle(
        new Request("http://localhost/api/users/current", {
          headers: { Authorization: `Bearer ${token}` },
        }),
      );
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Unauthorized" });
    });
  });

  describe("DELETE /api/users/logout", () => {
    it("logs out with case-insensitive bearer and does not delete other sessions", async () => {
      await registerTestUser();
      const s1 = (await loginTestUser()).body.data!;
      const s2 = (await loginTestUser()).body.data!;

      const logoutRes = await app.handle(
        new Request("http://localhost/api/users/logout", {
          method: "DELETE",
          headers: { Authorization: `bearer ${s1}` },
        }),
      );
      expect(logoutRes.status).toBe(200);
      expect(await logoutRes.json()).toEqual({ data: "OK" });

      // s1 should be deleted from sessions and s2 should remain
      const s1Rows = await db
        .select()
        .from(sessions)
        .where(eq(sessions.token, s1));
      expect(s1Rows.length).toBe(0);

      const s2Rows = await db
        .select()
        .from(sessions)
        .where(eq(sessions.token, s2));
      expect(s2Rows.length).toBe(1);

      // s2 should still be valid
      const currentS2 = await app.handle(
        new Request("http://localhost/api/users/current", {
          headers: { Authorization: `Bearer ${s2}` },
        }),
      );
      expect(currentS2.status).toBe(200);
    });

    it("fails without Authorization header, with bad format, or with unknown token", async () => {
      const headersList = [
        undefined,
        "invalid-format",
        "Bearer ",
        "Bearer bad token",
        "Bearer 00000000-0000-0000-0000-000000000000",
      ];

      for (const auth of headersList) {
        const res = await app.handle(
          new Request("http://localhost/api/users/logout", {
            method: "DELETE",
            headers: auth ? { Authorization: auth } : undefined,
          }),
        );
        expect(res.status).toBe(401);
        expect(await res.json()).toEqual({ error: "Unauthorized" });
      }
    });

    it("fails when logging out again with an already logged out token", async () => {
      await registerTestUser();
      const token = (await loginTestUser()).body.data!;
      await app.handle(
        new Request("http://localhost/api/users/logout", {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }),
      );

      const secondLogout = await app.handle(
        new Request("http://localhost/api/users/logout", {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }),
      );
      expect(secondLogout.status).toBe(401);
      expect(await secondLogout.json()).toEqual({ error: "Unauthorized" });
    });
  });
});
