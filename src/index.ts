import { Elysia } from "elysia";
import { healthRoutes } from "./routes/health";
import { usersRoutes } from "./routes/users-route";

const port = Number(process.env.PORT ?? 3000);

const app = new Elysia()
  .get("/", () => ({ message: "API is running" }))
  .use(healthRoutes)
  .use(usersRoutes)
  .listen(port);

console.log(`Server running at http://${app.server?.hostname}:${app.server?.port}`);

export type App = typeof app;
