import type { Prisma } from "@prisma/client";
import { db } from "./database.js";
import { membership } from "./projects.js";
import {
  AppError,
  type CustomerInput,
  type ProductInput,
  type OrderInput,
} from "../domain/sales.js";

const withLines = { lines: { orderBy: { position: "asc" as const } } };
function salesStore(
  tx: Prisma.TransactionClient,
  userId: string,
  projectId: string,
  orgId: string,
) {
  return {
    catalog: async () => ({
      customers: await tx.customer.findMany({
        where: { orgId },
        orderBy: { code: "asc" },
      }),
      products: await tx.product.findMany({
        where: { orgId },
        orderBy: { code: "asc" },
      }),
    }),
    orders: () =>
      tx.salesOrder.findMany({
        where: { projectId },
        orderBy: { number: "desc" },
        include: withLines,
      }),
    events: () =>
      tx.salesEvent.findMany({
        where: { projectId },
        orderBy: [{ at: "desc" }, { id: "desc" }],
        take: 50,
      }),
    customer: (input: CustomerInput) =>
      tx.customer.create({ data: { orgId, ...input } }),
    product: (input: ProductInput) =>
      tx.product.create({ data: { orgId, ...input } }),
    async snapshot(input: OrderInput) {
      const customer = await tx.customer.findFirst({
        where: { id: input.customerId, orgId },
      });
      const products = await tx.product.findMany({
        where: { orgId, id: { in: input.lines.map((l) => l.productId) } },
      });
      if (!customer || products.length !== input.lines.length)
        throw new AppError(
          400,
          "取引先・商品はこの組織のマスターから選択してください",
        );
      const byId = new Map(products.map((p) => [p.id, p]));
      return {
        customerId: customer.id,
        customerName: customer.name,
        lines: input.lines.map(({ productId, quantity }, position) => {
          const product = byId.get(productId)!;
          return {
            productId,
            quantity,
            position,
            productCode: product.code,
            productName: product.name,
            unitPrice: product.unitPrice,
          };
        }),
      };
    },
    nextNumber: async () =>
      (
        await tx.project.update({
          where: { id: projectId },
          data: { lastOrderNumber: { increment: 1 } },
          select: { lastOrderNumber: true },
        })
      ).lastOrderNumber,
    async saveNew(number: number, customerId: string, customerName: string) {
      return tx.salesOrder.create({
        data: { projectId, orgId, number, customerId, customerName },
      });
    },
    async changeDraft(
      id: string,
      version: number,
      data: Pick<
        Prisma.SalesOrderUncheckedUpdateManyInput,
        "customerId" | "customerName" | "status" | "confirmedAt"
      >,
    ) {
      const order = await tx.salesOrder.findFirst({ where: { id, projectId } });
      if (!order) throw new AppError(404, "受注が見つかりません");
      const result = await tx.salesOrder.updateMany({
        where: { id, projectId, version, status: "DRAFT" },
        data: { ...data, version: { increment: 1 } },
      });
      if (!result.count)
        throw new AppError(
          409,
          "この受注は確定済みか、他の利用者が更新しました。開き直してください",
        );
      return order;
    },
    replaceLines: async (
      orderId: string,
      lines: Array<{
        productId: string;
        quantity: number;
        position: number;
        productCode: string;
        productName: string;
        unitPrice: number;
      }>,
    ) => {
      await tx.salesOrderLine.deleteMany({ where: { orderId, orgId } });
      await tx.salesOrderLine.createMany({
        data: lines.map((l) => ({ ...l, orderId, orgId })),
      });
    },
    log: (action: string, subjectId: string, label: string) =>
      tx.salesEvent.create({
        data: { projectId, userId, action, subjectId, label },
      }),
  };
}
export function withSalesStore<T>(
  userId: string,
  projectId: string,
  run: (
    store: ReturnType<typeof salesStore>,
    role: "VIEWER" | "EDITOR",
  ) => Promise<T>,
) {
  return db.$transaction(
    async (tx) => {
      const member = await tx.projectMember.findFirst({
        where: { userId, projectId, project: membership(userId) },
        select: { role: true, project: { select: { orgId: true } } },
      });
      if (!member) throw new AppError(404, "プロジェクトが見つかりません");
      return run(
        salesStore(tx, userId, projectId, member.project.orgId),
        member.role,
      );
    },
    { isolationLevel: "RepeatableRead" },
  );
}
