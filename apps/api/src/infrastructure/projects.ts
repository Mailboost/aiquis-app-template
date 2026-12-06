import { Prisma } from "@prisma/client";
import { db } from "./database.js";

export const membership = (userId: string) => ({
  members: { some: { userId } },
  org: { members: { some: { userId } } },
});
export function listProjects(userId: string) {
  return db.project
    .findMany({
      where: membership(userId),
      select: {
        id: true,
        name: true,
        org: { select: { id: true, name: true } },
        members: { where: { userId }, select: { role: true } },
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
    })
    .then((rows) =>
      rows.map(({ members, ...p }) => ({ ...p, role: members[0].role })),
    );
}
export async function provision(issuer: string, subject: string, demo = false) {
  // Create the user, personal organization and first project as a single transaction.
  const where = { issuer_subject: { issuer, subject } };
  const existing = await db.user.findUnique({ where });
  if (existing) return existing;
  try {
    return await db.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { issuer, subject } });
      const org = await tx.organization.create({
        data: {
          name: "マイワークスペース",
          members: { create: { userId: user.id, role: "ADMIN" } },
        },
      });
      await tx.project.create({
        data: {
          orgId: org.id,
          name: "国内営業",
          members: { create: { userId: user.id, role: "EDITOR" } },
        },
      });
      if (demo) {
        await tx.customer.createMany({
          data: [
            { orgId: org.id, code: "C-001", name: "青葉商事" },
            { orgId: org.id, code: "C-002", name: "北浜デザイン" },
          ],
        });
        await tx.product.createMany({
          data: [
            {
              orgId: org.id,
              code: "P-001",
              name: "デスクライト",
              unitPrice: 6800,
            },
            {
              orgId: org.id,
              code: "P-002",
              name: "ノートスタンド",
              unitPrice: 4200,
            },
          ],
        });
      }
      return user;
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    )
      return db.user.findUniqueOrThrow({ where });
    throw error;
  }
}
