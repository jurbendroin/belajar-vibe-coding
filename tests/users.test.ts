import { afterAll, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import { Elysia } from "elysia";
import { db } from "../src/db/index";
import { users } from "../src/db/schema";
import { usersRoutes } from "../src/routes/users-route";

const app = new Elysia().use(usersRoutes);
const testEmail = `test-${crypto.randomUUID()}@localhost`;

describe("User Auth & Logout API", () => {
  let token = "";

  afterAll(async () => {
    await db.delete(users).where(eq(users.email, testEmail));
  });

  it("registers and logs in a user", async () => {
    const regRes = await app.handle(
      new Request("http://localhost/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Test User",
          email: testEmail,
          password: "secret",
        }),
      }),
    );
    expect(regRes.status).toBe(201);

    const loginRes = await app.handle(
      new Request("http://localhost/api/users/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: testEmail, password: "secret" }),
      }),
    );
    expect(loginRes.status).toBe(200);
    const loginBody = (await loginRes.json()) as { data: string };
    expect(typeof loginBody.data).toBe("string");
    token = loginBody.data;
  });

  it("rejects logout without or with invalid Authorization header", async () => {
    const noHeader = await app.handle(
      new Request("http://localhost/api/users/logout", { method: "DELETE" }),
    );
    expect(noHeader.status).toBe(401);

    const badFormat = await app.handle(
      new Request("http://localhost/api/users/logout", {
        method: "DELETE",
        headers: { Authorization: "Bearer bad token" },
      }),
    );
    expect(badFormat.status).toBe(401);
  });

  it("logs out successfully with case-insensitive Bearer prefix and invalidates token", async () => {
    const logoutRes = await app.handle(
      new Request("http://localhost/api/users/logout", {
        method: "DELETE",
        headers: { Authorization: `bearer ${token}` },
      }),
    );
    expect(logoutRes.status).toBe(200);
    expect(await logoutRes.json()).toEqual({ data: "OK" });

    const currentAfter = await app.handle(
      new Request("http://localhost/api/users/current", {
        headers: { Authorization: `Bearer ${token}` },
      }),
    );
    expect(currentAfter.status).toBe(401);

    const logoutAgain = await app.handle(
      new Request("http://localhost/api/users/logout", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }),
    );
    expect(logoutAgain.status).toBe(401);
  });
});
