import { Elysia } from "elysia";
import { checkDbConnection } from "../db/index";

export const healthRoutes = new Elysia().get("/health", async ({ set }) => {
  const isDbConnected = await checkDbConnection();

  if (!isDbConnected) {
    set.status = 503;
    return { status: "error", database: "disconnected" };
  }

  return { status: "ok", database: "connected" };
});
