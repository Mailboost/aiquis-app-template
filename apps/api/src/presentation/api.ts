import { Hono } from "hono";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { AppError, patchInput, taskInput } from "../domain/task.js";
import {
  addTask,
  board,
  history,
  updateTask,
  removeTask,
} from "../application/tasks.js";
import { auth, currentUser, demo, origin } from "../infrastructure/auth.js";
import { listProjects, createProject } from "../infrastructure/projects.js";

export const api = new Hono<{ Variables: { userId: string } }>();
api.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  if (
    !["GET", "HEAD"].includes(c.req.method) &&
    c.req.header("origin") !== origin
  )
    return c.json({ error: "送信元を確認できません" }, 403);
  await next();
});
api.route("/auth", auth);
api.get("/session", async (c) =>
  c.json({ userId: await currentUser(c), demo }),
);
api.use("/projects/*", async (c, next) => {
  const id = await currentUser(c);
  if (!id) return c.json({ error: "ログインしてください" }, 401);
  c.set("userId", id);
  await next();
});
api.get("/projects", async (c) => c.json(await listProjects(c.get("userId"))));
api.post("/projects", async (c) => {
  const { name, orgId } = z
    .object({
      name: z.string().trim().min(1).max(80),
      orgId: z.string().min(1),
    })
    .parse(await c.req.json());
  return c.json(await createProject(c.get("userId"), orgId, name), 201);
});
api.get("/projects/:id/tasks", async (c) =>
  c.json(await board(c.get("userId"), c.req.param("id"))),
);
api.get("/projects/:id/history", async (c) =>
  c.json(await history(c.get("userId"), c.req.param("id"))),
);
api.post("/projects/:id/tasks", async (c) =>
  c.json(
    await addTask(
      c.get("userId"),
      c.req.param("id"),
      taskInput.parse(await c.req.json()),
    ),
    201,
  ),
);
api.patch("/projects/:id/tasks/:task", async (c) => {
  const { version, patch } = z
    .object({ version: z.number().int().positive(), patch: patchInput })
    .parse(await c.req.json());
  return c.json(
    await updateTask(
      c.get("userId"),
      c.req.param("id"),
      c.req.param("task"),
      version,
      patch,
    ),
  );
});
api.delete("/projects/:id/tasks/:task", async (c) => {
  const { version } = z
    .object({ version: z.number().int().positive() })
    .parse(await c.req.json());
  await removeTask(
    c.get("userId"),
    c.req.param("id"),
    c.req.param("task"),
    version,
  );
  return c.json({ ok: true });
});
api.onError((e, c) => {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034")
    return c.json(
      { error: "同時に更新されました。最新の内容を確認してください" },
      409,
    );
  if (e instanceof AppError) return c.json({ error: e.message }, e.status);
  if (e instanceof z.ZodError || e instanceof SyntaxError)
    return c.json({ error: "入力内容を確認してください" }, 400);
  console.error("API request failed", e.name);
  return c.json(
    { error: "処理に失敗しました。サーバーの設定を確認してください" },
    500,
  );
});
