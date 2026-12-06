import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { api } from "../src/presentation/api.js";
import { db } from "../src/infrastructure/database.js";
import { origin } from "../src/infrastructure/auth.js";
import { provision, listProjects } from "../src/infrastructure/projects.js";

const issuer = "urn:aiquis:test:" + randomUUID();
const rows: {
  userId: string;
  cookie: string;
  projectId: string;
  orgId: string;
}[] = [];
before(async () => {
  for (const subject of ["editor", "viewer", "outsider"]) {
    const user = await provision(issuer, subject);
    const [project] = await listProjects(user.id);
    const token = randomUUID();
    await db.session.create({
      data: {
        hash: createHash("sha256").update(token).digest("hex"),
        userId: user.id,
        expiresAt: new Date(Date.now() + 60000),
      },
    });
    rows.push({
      userId: user.id,
      cookie: "aiquis_session=" + token,
      projectId: project.id,
      orgId: project.org.id,
    });
  }
  await db.orgMember.create({
    data: { orgId: rows[0].orgId, userId: rows[1].userId },
  });
  await db.projectMember.create({
    data: {
      projectId: rows[0].projectId,
      userId: rows[1].userId,
      role: "VIEWER",
    },
  });
});
after(async () => {
  const orgIds = rows.map((r) => r.orgId),
    ids = rows.map((r) => r.userId);
  await db.$transaction([
    db.audit.deleteMany({ where: { userId: { in: ids } } }),
    db.project.deleteMany({ where: { orgId: { in: orgIds } } }),
    db.organization.deleteMany({ where: { id: { in: orgIds } } }),
    db.user.deleteMany({ where: { issuer } }),
  ]);
  await db.$disconnect();
});
function call(path: string, cookie = "", method = "GET", payload?: unknown) {
  return api.request(path, {
    method,
    headers: { cookie, origin, "content-type": "application/json" },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
}
test("project access, mutations, optimistic locking and atomic audit", async () => {
  const [editor, viewer, outsider] = rows;
  const base = "/projects/" + editor.projectId;
  const payload = { title: "Review", description: "", status: "TODO" };
  assert.equal((await call("/projects")).status, 401);
  assert.equal((await call(base + "/tasks", viewer.cookie)).status, 200);
  assert.equal((await call(base + "/tasks", outsider.cookie)).status, 404);
  assert.equal(
    (await call(base + "/tasks", viewer.cookie, "POST", payload)).status,
    403,
  );
  assert.equal((await call(base + "/history", viewer.cookie)).status, 403);
  assert.equal(
    (
      await call(base + "/tasks", editor.cookie, "POST", {
        ...payload,
        title: " ",
      })
    ).status,
    400,
  );
  const response = await call(base + "/tasks", editor.cookie, "POST", payload);
  assert.equal(response.status, 201);
  const task = await response.json();
  const path = base + "/tasks/" + task.id;
  const patch = { version: 1, patch: { status: "DONE" } };
  assert.equal(
    (
      await call(
        "/projects/" + outsider.projectId + "/tasks/" + task.id,
        outsider.cookie,
        "PATCH",
        patch,
      )
    ).status,
    404,
  );
  assert.equal((await call(path, viewer.cookie, "PATCH", patch)).status, 403);
  assert.equal((await call(path, editor.cookie, "PATCH", patch)).status, 200);
  assert.equal((await call(path, editor.cookie, "PATCH", patch)).status, 409);
  assert.equal(
    (await call(path, viewer.cookie, "DELETE", { version: 2 })).status,
    403,
  );
  assert.equal(
    (await call(path, editor.cookie, "DELETE", { version: 2 })).status,
    200,
  );
  const events = await (await call(base + "/history", editor.cookie)).json();
  assert.deepEqual(
    events.map((e: { action: string }) => e.action),
    ["task.deleted", "task.updated", "task.created"],
  );
  await db.orgMember.delete({
    where: { orgId_userId: { orgId: editor.orgId, userId: viewer.userId } },
  });
  assert.equal((await call(base + "/tasks", viewer.cookie)).status, 404);
});
