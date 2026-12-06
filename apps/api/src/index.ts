import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { api } from "./presentation/api.js";
import { demo } from "./infrastructure/auth.js";

const app = new Hono();
app.route("/api", api);
app.all("/api/*", (c) => c.json({ error: "APIが見つかりません" }, 404));
app.use("/*", serveStatic({ root: "../web/dist" }));
app.get("/*", serveStatic({ path: "../web/dist/index.html" }));
serve({
  fetch: app.fetch,
  hostname: demo ? "127.0.0.1" : process.env.HOST || "127.0.0.1",
  port: Number(process.env.PORT || 3100),
});
