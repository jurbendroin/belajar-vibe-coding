import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import { Elysia } from "elysia";
import { db } from "../src/db/index";
import { users } from "../src/db/schema";
import { usersRoutes } from "../src/routes/users-route";

const app = new Elysia().use(usersRoutes);
const testEmail = `test-${crypto.randomUUID()}@localhost`;

describe("User Auth & Logout API", () => {
  let token = "";

  beforeAll(async () => {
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

  afterAll(async () => {
    await db.delete(users).where(eq(users.email, testEmail));
  });

  it("rejects logout without, invalid, or unknown Authorization token", async () => {
    const noHeader = await app.handle(
      new Request("http://localhost/api/users/logout", { method: "DELETE" }),
    );
    expect(noHeader.status).toBe(401);
    expect(await noHeader.json()).toEqual({ error: "Unauthorized" });

    const badFormat = await app.handle(
      new Request("http://localhost/api/users/logout", {
        method: "DELETE",
        headers: { Authorization: "Bearer bad token" },
      }),
    );
    expect(badFormat.status).toBe(401);
    expect(await badFormat.json()).toEqual({ error: "Unauthorized" });

    const unknownToken = await app.handle(
      new Request("http://localhost/api/users/logout", {
        method: "DELETE",
        headers: {
          Authorization: "Bearer 00000000-0000-0000-0000-000000000000",
        },
      }),
    );
    expect(unknownToken.status).toBe(401);
    expect(await unknownToken.json()).toEqual({ error: "Unauthorized" });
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
    expect(await currentAfter.json()).toEqual({ error: "Unauthorized" });

    const logoutAgain = await app.handle(
      new Request("http://localhost/api/users/logout", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }),
    );
    expect(logoutAgain.status).toBe(401);
    expect(await logoutAgain.json()).toEqual({ error: "Unauthorized" });
  });

  it("rejects registration when name or email exceeds 255 characters", async () => {
    const longNameRes = await app.handle(
      new Request("http://localhost/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "a".repeat(300),
          email: `long-name-${crypto.randomUUID()}@localhost`,
          password: "secret",
        }),
      }),
    );
    expect([400, 422]).toContain(longNameRes.status);

    const longEmailRes = await app.handle(
      new Request("http://localhost/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Valid Name",
          email: `${"a".repeat(250)}@localhost`,
          password: "secret",
        }),
      }),
    );
    expect([400, 422]).toContain(longEmailRes.status);
  });
});
