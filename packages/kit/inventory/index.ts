import { Hono } from "hono";
import { z } from "zod";
import { AppError, db, membership } from "@aiquis/kit/runtime";

const input = z
  .object({
    productId: z.string().min(1),
    onHand: z.number().int().nonnegative().safe(),
  })
  .strict();

// Compare the supplied stock count with confirmed demand in this project.
export async function checkAvailability(
  userId: string,
  projectId: string,
  { productId, onHand }: z.infer<typeof input>,
) {
  const product = await db.product.findFirst({
    where: {
      id: productId,
      org: { projects: { some: { id: projectId, ...membership(userId) } } },
    },
    select: {
      lines: {
        where: { order: { projectId, status: "CONFIRMED" } },
        select: { quantity: true },
      },
    },
  });
  if (!product) throw new AppError(404, "商品が見つかりません");
  const demand = product.lines.reduce((sum, line) => sum + line.quantity, 0);
  return { productId, onHand, demand, shortage: Math.max(0, demand - onHand) };
}

export const inventory = new Hono<{ Variables: { userId: string } }>();
inventory.post("/projects/:id/inventory/availability", async (c) =>
  c.json(
    await checkAvailability(
      c.get("userId"),
      c.req.param("id"),
      input.parse(await c.req.json()),
    ),
  ),
);
