import { Hono } from "hono";
import { z } from "zod";
import {
  createOrganization,
  organizationsFor,
} from "../infrastructure/admin-store.js";
import {
  addMember,
  adminOverview,
  changeMember,
  createProject,
  grantProjectRole,
  renameOrganization,
  renameProject,
} from "../application/administration.js";
const nameInput = z.object({ name: z.string().trim().min(1).max(80) }).strict();
const orgRole = z.object({ role: z.enum(["ADMIN", "MEMBER"]) }).strict();
const projectRole = z
  .object({ role: z.enum(["EDITOR", "VIEWER"]).nullable() })
  .strict();
export const organizations = new Hono<{ Variables: { userId: string } }>();
organizations.get("/", async (c) =>
  c.json(await organizationsFor(c.get("userId"))),
);
organizations.post("/", async (c) =>
  c.json(
    await createOrganization(
      c.get("userId"),
      nameInput.parse(await c.req.json()).name,
    ),
    201,
  ),
);
organizations.get("/:org/admin", async (c) =>
  c.json(await adminOverview(c.get("userId"), c.req.param("org"))),
);
organizations.patch("/:org", async (c) => {
  await renameOrganization(
    c.get("userId"),
    c.req.param("org"),
    nameInput.parse(await c.req.json()).name,
  );
  return c.json({ ok: true });
});
organizations.post("/:org/members", async (c) => {
  const { name, userId } = nameInput
    .extend({ userId: z.string().trim().min(1).max(128) })
    .parse(await c.req.json());
  await addMember(c.get("userId"), c.req.param("org"), userId, name);
  return c.json({ ok: true }, 201);
});
organizations.patch("/:org/members/:id", async (c) => {
  await changeMember(c.get("userId"), c.req.param("org"), c.req.param("id"), {
    kind: "name",
    ...nameInput.parse(await c.req.json()),
  });
  return c.json({ ok: true });
});
organizations.put("/:org/members/:id/role", async (c) => {
  await changeMember(c.get("userId"), c.req.param("org"), c.req.param("id"), {
    kind: "role",
    ...orgRole.parse(await c.req.json()),
  });
  return c.json({ ok: true });
});
organizations.delete("/:org/members/:id", async (c) => {
  await changeMember(c.get("userId"), c.req.param("org"), c.req.param("id"), {
    kind: "remove",
  });
  return c.json({ ok: true });
});
organizations.post("/:org/projects", async (c) =>
  c.json(
    await createProject(
      c.get("userId"),
      c.req.param("org"),
      nameInput.parse(await c.req.json()).name,
    ),
    201,
  ),
);
organizations.patch("/:org/projects/:id", async (c) => {
  await renameProject(
    c.get("userId"),
    c.req.param("org"),
    c.req.param("id"),
    nameInput.parse(await c.req.json()).name,
  );
  return c.json({ ok: true });
});
organizations.put("/:org/projects/:project/members/:id", async (c) => {
  await grantProjectRole(
    c.get("userId"),
    c.req.param("org"),
    c.req.param("project"),
    c.req.param("id"),
    projectRole.parse(await c.req.json()).role,
  );
  return c.json({ ok: true });
});
