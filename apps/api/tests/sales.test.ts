import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { api } from "../src/presentation/api.js";
import { db } from "@aiquis/kit/runtime";
import { checkAvailability } from "@aiquis/kit/inventory";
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
  const orgIds = rows.map((r) => r.orgId);
  await db.$transaction([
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
test("organization catalog, draft, confirmation and transactional access checks", async () => {
  const [editor, viewer, outsider] = rows;
  const base = "/projects/" + editor.projectId;
  const post = (path: string, body: unknown, cookie = editor.cookie) =>
    call(base + path, cookie, "POST", body);
  assert.equal((await call(base + "/sales")).status, 401);
  assert.equal((await call(base + "/sales", outsider.cookie)).status, 404);
  assert.equal((await call(base + "/sales", viewer.cookie)).status, 200);
  assert.equal(
    (await post("/customers", { code: "a", name: "顧客" }, viewer.cookie))
      .status,
    403,
  );
  assert.equal(
    (
      await call("/projects", viewer.cookie, "POST", {
        name: "Escalation",
        orgId: editor.orgId,
      })
    ).status,
    403,
  );
  const registration = await post("/customers", {
    code: "c-1",
    name: "青葉商事",
  });
  assert.equal(registration.status, 201);
  const customer = await registration.json();
  assert.equal(
    (await post("/customers", { code: "C-1", name: "同一コード" })).status,
    409,
  );
  const product = await (
    await post("/products", { code: "p1", name: "ライト", unitPrice: 7800 })
  ).json();
  const product2 = await (
    await post("/products", { code: "p2", name: "電球", unitPrice: 550 })
  ).json();
  const draft = {
    customerId: customer.id,
    lines: [
      { productId: product.id, quantity: 2 },
      { productId: product2.id, quantity: 3 },
    ],
  };
  assert.equal((await post("/orders", { ...draft, lines: [] })).status, 400);
  for (const line of [
    { productId: product.id, quantity: 0 },
    { productId: product.id, quantity: 1, unitPrice: 1 },
  ]) {
    assert.equal(
      (await post("/orders", { ...draft, lines: [line] })).status,
      400,
    );
  }
  const foreignProduct = await (
    await call(
      "/projects/" + outsider.projectId + "/products",
      outsider.cookie,
      "POST",
      { code: "P1", name: "別組織", unitPrice: 20 },
    )
  ).json();
  assert.equal(
    (
      await post("/orders", {
        ...draft,
        lines: [{ productId: foreignProduct.id, quantity: 1 }],
      })
    ).status,
    400,
  );
  const other = await (
    await call("/projects", editor.cookie, "POST", {
      name: "他営業部",
      orgId: editor.orgId,
    })
  ).json();
  const otherPath = "/projects/" + other.id;
  const orderResponse = await post("/orders", draft);
  assert.equal(orderResponse.status, 201);
  const { id } = await orderResponse.json();
  const stock = { productId: product.id, onHand: 3 };
  const availability = () =>
    checkAvailability(viewer.userId, editor.projectId, stock);
  assert.equal((await availability()).demand, 0);
  await assert.rejects(
    checkAvailability(outsider.userId, editor.projectId, stock),
    {
      status: 404,
    },
  );
  const endpoint = "/orders/" + id;
  assert.equal(
    (
      await call(otherPath + endpoint + "/confirm", editor.cookie, "POST", {
        version: 1,
      })
    ).status,
    404,
  );
  const shared = await (await call(otherPath + "/sales", editor.cookie)).json();
  assert.equal(shared.products.length, 2);
  assert.equal(shared.customers[0].id, customer.id);
  assert.equal(shared.orders.length, 0);
  const updated = {
    ...draft,
    version: 1,
    lines: [
      { productId: product.id, quantity: 4 },
      { productId: product2.id, quantity: 1 },
    ],
  };
  assert.equal(
    (await call(base + endpoint, editor.cookie, "PUT", updated)).status,
    200,
  );
  assert.equal(
    (await call(base + endpoint, editor.cookie, "PUT", updated)).status,
    409,
  );
  assert.equal(
    (await post(endpoint + "/confirm", { version: 2 }, viewer.cookie)).status,
    403,
  );
  const simultaneous = await Promise.all([
    post(endpoint + "/confirm", { version: 2 }),
    post(endpoint + "/confirm", { version: 2 }),
  ]);
  assert.deepEqual(simultaneous.map((r) => r.status).sort(), [200, 409]);
  assert.equal(
    (
      await call(base + endpoint, editor.cookie, "PUT", {
        ...updated,
        version: 3,
      })
    ).status,
    409,
  );
  assert.equal((await post(endpoint + "/confirm", { version: 3 })).status, 409);
  await db.product.update({
    where: { id: product.id },
    data: { name: "改名", unitPrice: 10000 },
  });
  const result = await (await call(base + "/sales", viewer.cookie)).json();
  const order = result.orders[0];
  assert.equal(order.status, "CONFIRMED");
  assert.deepEqual(await availability(), { ...stock, demand: 4, shortage: 1 });
  assert.equal(
    (await checkAvailability(editor.userId, other.id, stock)).demand,
    0,
  );
  assert.ok(order.confirmedAt);
  assert.deepEqual(
    order.lines.map(
      (l: { productName: string; unitPrice: number; quantity: number }) => [
        l.productName,
        l.unitPrice,
        l.quantity,
      ],
    ),
    [
      ["ライト", 7800, 4],
      ["電球", 550, 1],
    ],
  );
  const events = await (await call(base + "/history", editor.cookie)).json();
  assert.equal(
    events.filter((e: { action: string }) => e.action === "order.confirmed")
      .length,
    1,
  );
  assert.equal(events.length, 6);
  assert.equal((await call(base + "/history", viewer.cookie)).status, 403);
  await db.orgMember.delete({
    where: { orgId_userId: { orgId: editor.orgId, userId: viewer.userId } },
  });
  assert.equal((await call(base + "/sales", viewer.cookie)).status, 404);
});

test("organization administration, membership lifecycle and last-admin concurrency", async () => {
  const [owner, other, outsider] = rows;
  const go = (
    url: string,
    method = "GET",
    data?: unknown,
    cookie = owner.cookie,
  ) => call(url, cookie, method, data);
  assert.equal((await call("/organizations")).status, 401);
  const made = await go("/organizations", "POST", { name: "管理テスト" });
  assert.equal(made.status, 201);
  const org = await made.json(),
    root = "/organizations/" + org.id;
  try {
    const detail = async () => (await go(root + "/admin")).json();
    assert.equal((await detail()).projects.length, 0);
    assert.equal(
      (await go(root + "/admin", "GET", undefined, outsider.cookie)).status,
      404,
    );
    assert.equal((await go(root, "PATCH", { name: "営業本部" })).status, 200);
    const p = await (
      await go(root + "/projects", "POST", { name: "東日本" })
    ).json();
    assert.equal(
      (
        await go(root + "/projects/" + outsider.projectId, "PATCH", {
          name: "他組織",
        })
      ).status,
      404,
    );
    assert.equal(
      (await go(root + "/projects/" + p.id, "PATCH", { name: "営業一課" }))
        .status,
      200,
    );
    const user = root + "/members/" + other.userId,
      scope = root + "/projects/" + p.id + "/members/" + other.userId;
    assert.equal(
      (
        await go(root + "/members", "POST", {
          userId: other.userId,
          name: "佐藤",
        })
      ).status,
      201,
    );
    assert.equal(
      (
        await go(root + "/members", "POST", {
          userId: other.userId,
          name: "佐藤",
        })
      ).status,
      409,
    );
    assert.equal((await go(user, "PATCH", { name: "佐藤 営業" })).status, 200);
    assert.equal(
      (await go(user + "/role", "PUT", { role: "ADMIN" }, other.cookie)).status,
      403,
    );
    assert.equal(
      (
        await go(
          root + "/projects/" + p.id + "/members/" + outsider.userId,
          "PUT",
          { role: "EDITOR" },
        )
      ).status,
      404,
    );
    const catalog = "/projects/" + p.id + "/customers";
    const write = () =>
      go(catalog, "POST", { name: "顧客", code: "A1" }, other.cookie);
    assert.equal((await write()).status, 404);
    assert.equal((await go(scope, "PUT", { role: "VIEWER" })).status, 200);
    assert.equal(
      (await go("/projects/" + p.id + "/sales", "GET", undefined, other.cookie))
        .status,
      200,
    );
    assert.equal((await write()).status, 403);
    assert.equal((await go(scope, "PUT", { role: "EDITOR" })).status, 200);
    assert.equal((await write()).status, 201);
    assert.equal(
      (await go(root + "/admin", "GET", undefined, other.cookie)).status,
      403,
    );
    assert.equal((await go(scope, "PUT", { role: null })).status, 200);
    assert.equal((await write()).status, 404);
    assert.equal((await go(scope, "PUT", { role: "EDITOR" })).status, 200);
    assert.equal((await go(user, "DELETE")).status, 200);
    assert.equal((await write()).status, 404);
    assert.equal(
      await db.projectMember.count({
        where: { userId: other.userId, projectId: p.id },
      }),
      0,
    );
    assert.equal(
      (await go(root + "/members/" + owner.userId, "DELETE")).status,
      409,
    );
    assert.equal(
      (
        await go(root + "/members/" + owner.userId + "/role", "PUT", {
          role: "MEMBER",
        })
      ).status,
      409,
    );
    assert.ok(
      (await detail()).adminEvents.some(
        (e: { action: string; target: string }) =>
          e.action === "member.removed" && e.target === other.userId,
      ),
    );
    await go(root + "/members", "POST", { userId: other.userId, name: "佐藤" });
    await go(user + "/role", "PUT", { role: "ADMIN" });
    const result = await Promise.all([
      go(root + "/members/" + owner.userId + "/role", "PUT", {
        role: "MEMBER",
      }),
      go(user + "/role", "PUT", { role: "MEMBER" }, other.cookie),
    ]);
    assert.deepEqual(result.map((r) => r.status).sort(), [200, 409]);
    assert.equal(
      await db.orgMember.count({ where: { orgId: org.id, role: "ADMIN" } }),
      1,
    );
  } finally {
    await db.project.deleteMany({ where: { orgId: org.id } });
    await db.organization.delete({ where: { id: org.id } });
  }
});
