import { t } from "elysia";

// Hanya untuk dokumentasi OpenAPI, tanpa validasi tambahan pada handler.
export function jsonResponse(
  description: string,
  example: Record<string, unknown>,
  schema: ReturnType<typeof t.Object> = t.Object(Object.fromEntries(Object.keys(example).map(key => [key, t.String()]))),
) {
  return {
    description,
    content: { "application/json": { schema, example } },
  };
}

export const profileResponse = jsonResponse(
  "Profil pengguna",
  {
    data: {
      id: 1,
      name: "Sari",
      email: "sari@example.com",
      created_at: "2026-01-01T00:00:00.000Z",
    },
  },
  t.Object({
    data: t.Object({
      id: t.Integer(),
      name: t.String(),
      email: t.String(),
      created_at: t.String({ format: "date-time" }),
    }),
  }),
);
