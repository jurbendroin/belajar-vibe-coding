import { expect, it } from "bun:test";
import { app } from "../src/app";

const get = (path: string) => app.handle(new Request("http://localhost" + path));

it("serves Swagger UI without authentication", async () => {
  const res = await get("/swagger");
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toContain("text/html");
  const html = await res.text();
  expect(html).toContain("swagger-ui");
  const url = html.match(/"url"\s*:\s*"([^"]+)"/)?.[1];
  expect(new URL(url ?? "", "http://localhost/swagger").href).toBe("http://localhost/swagger/json");
});

it("documents the six operations and their authentication requirements", async () => {
  const res = await get("/swagger/json");
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toContain("application/json");
  const spec = JSON.parse(await res.text());
  expect(spec.openapi).toMatch(/^3\./);
  expect(spec.info.title).toBe("Belajar Vibe Coding API");
  expect(spec.info.version).toBe("1.0.0");
  expect(spec.components.securitySchemes.bearerAuth).toMatchObject({
    type: "http", scheme: "bearer",
  });
  expect(spec.security ?? []).toEqual([]);

  const operations = [
    ["/", "get", ["200"], false],
    ["/health", "get", ["200", "503"], false],
    ["/api/users", "post", ["201", "400", "422", "500"], false],
    ["/api/users/login", "post", ["200", "400", "401", "422", "500"], false],
    ["/api/users/current", "get", ["200", "401", "500"], true],
    ["/api/users/logout", "delete", ["200", "401", "500"], true],
  ] as const;
  expect(Object.keys(spec.paths)).toHaveLength(operations.length);
  for (const [path, method, codes, secured] of operations) {
    const op = spec.paths[path][method];
    expect(op.summary).toBeTruthy();
    expect(op.description).toBeTruthy();
    expect(op.tags).toEqual([path.startsWith("/api/") ? "Pengguna" : "Sistem"]);
    expect(Object.keys(op.responses)).toEqual([...codes]);
    expect(op.security ?? []).toEqual(secured ? [{ bearerAuth: [] }] : []);
    if (method === "post") {
      const schema = op.requestBody.content["application/json"].schema;
      const fields = path === "/api/users" ? ["name", "email", "password"] : ["email", "password"];
      expect(schema.required).toEqual(fields);
      for (const field of fields) expect(schema.properties[field].example).toBeTruthy();
    }
  }
  const profile = spec.paths["/api/users/current"].get.responses["200"].content["application/json"];
  expect(JSON.stringify(profile)).not.toContain("password");
  expect(profile.schema.properties.data.properties.created_at.format).toBe("date-time");
  expect(Object.keys(profile.example.data).sort()).toEqual(["created_at", "email", "id", "name"]);
});
