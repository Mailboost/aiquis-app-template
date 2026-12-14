import { AppError, db, membership } from "@aiquis/kit/runtime";
import { generateDraft } from "../infrastructure/ai-gateway.js";
import { requireEditor } from "../modules.js";

export async function orderDraft(
  userId: string,
  projectId: string,
  id: string,
  version: number,
  signal: AbortSignal,
) {
  const order = await db.salesOrder.findFirst({
    where: { id, projectId, project: membership(userId) },
    select: {
      orgId: true,
      version: true,
      project: {
        select: { members: { where: { userId }, select: { role: true } } },
      },
      lines: {
        orderBy: { position: "asc" },
        select: { productName: true, quantity: true, unitPrice: true },
      },
    },
  });
  if (!order) throw new AppError(404, "受注が見つかりません");
  requireEditor(order.project.members[0].role);
  if (order.version !== version)
    throw new AppError(409, "最新の受注内容を確認してください");
  return generateDraft(
    { orgId: order.orgId, projectId, userId, lines: order.lines },
    signal,
  );
}
