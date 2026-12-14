import { orderDraft } from "../application/order-draft.js";
import { gatewayEnabled, GatewayError } from "../infrastructure/ai-gateway.js";
import { Hono } from "hono";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { AppError } from "@aiquis/kit/runtime";
import {
  extensions,
  createProject,
  orderInput,
  customerInput,
  productInput,
  versionInput,
  sales,
  history,
  registerMaster,
  saveOrder,
  confirmOrder,
} from "../modules.js";
import { auth, currentUser, demo, origin } from "../infrastructure/auth.js";
import { organizations } from "./organizations.js";
import { listProjects } from "../infrastructure/projects.js";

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
api.use("*", async (c, next) => {
  const id = await currentUser(c);
  if (!id) return c.json({ error: "ログインしてください" }, 401);
  c.set("userId", id);
  await next();
});
api.route("/organizations", organizations);
api.route("/", extensions);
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
api.get("/projects/:id/sales", async (c) =>
  c.json({
    ...(await sales(c.get("userId"), c.req.param("id"))),
    gatewayEnabled,
  }),
);
api.get("/projects/:id/history", async (c) =>
  c.json(await history(c.get("userId"), c.req.param("id"))),
);
api.post("/projects/:id/customers", async (c) =>
  c.json(
    await registerMaster(
      c.get("userId"),
      c.req.param("id"),
      customerInput.parse(await c.req.json()),
    ),
    201,
  ),
);
api.post("/projects/:id/products", async (c) =>
  c.json(
    await registerMaster(
      c.get("userId"),
      c.req.param("id"),
      productInput.parse(await c.req.json()),
    ),
    201,
  ),
);
api.post("/projects/:id/orders", async (c) =>
  c.json(
    await saveOrder(
      c.get("userId"),
      c.req.param("id"),
      orderInput.parse(await c.req.json()),
    ),
    201,
  ),
);
api.put("/projects/:id/orders/:order", async (c) => {
  const { version, ...input } = orderInput
    .extend(versionInput.shape)
    .parse(await c.req.json());
  return c.json(
    await saveOrder(c.get("userId"), c.req.param("id"), input, {
      id: c.req.param("order"),
      version,
    }),
  );
});
api.post("/projects/:id/orders/:order/confirm", async (c) => {
  const { version } = versionInput.parse(await c.req.json());
  return c.json(
    await confirmOrder(
      c.get("userId"),
      c.req.param("id"),
      c.req.param("order"),
      version,
    ),
  );
});
api.post("/projects/:id/orders/:order/email-draft", async (c) => {
  const { version } = versionInput.parse(await c.req.json());
  return c.json(
    await orderDraft(
      c.get("userId"),
      c.req.param("id"),
      c.req.param("order"),
      version,
      c.req.raw.signal,
    ),
  );
});
api.onError((e, c) => {
  if (e instanceof GatewayError) return c.json({ error: e.message }, e.status);
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
    return c.json({ error: "同じコードが登録されています" }, 409);
  if (
    (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034") ||
    (e.name === "DriverAdapterError" &&
      typeof e.cause === "object" &&
      e.cause !== null &&
      "kind" in e.cause &&
      e.cause.kind === "TransactionWriteConflict")
  )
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
