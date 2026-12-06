import { Prisma } from "@prisma/client";
import { db } from "./database.js";
import { AppError } from "../domain/task.js";

export const membership = (userId: string) => ({
  members: { some: { userId } },
  org: { members: { some: { userId } } },
});
export async function findRole(
  tx: Prisma.TransactionClient,
  projectId: string,
  userId: string,
) {
  const member = await tx.projectMember.findFirst({
    where: { userId, projectId, project: membership(userId) },
    select: { role: true },
  });
  if (!member) throw new AppError(404, "プロジェクトが見つかりません");
  return member.role;
}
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
export async function createProject(
  userId: string,
  orgId: string,
  name: string,
) {
  return db.$transaction(async (tx) => {
    if (
      !(await tx.orgMember.findUnique({
        where: { orgId_userId: { orgId, userId } },
      }))
    )
      throw new AppError(404, "組織が見つかりません");
    return tx.project.create({
      data: { name, orgId, members: { create: { userId, role: "EDITOR" } } },
      select: { id: true },
    });
  });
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
          members: { create: { userId: user.id } },
        },
      });
      await tx.project.create({
        data: {
          orgId: org.id,
          name: "はじめてのプロジェクト",
          members: { create: { userId: user.id, role: "EDITOR" } },
          ...(demo
            ? {
                tasks: {
                  create: [
                    { title: "トップページの構成を決める", status: "TODO" },
                    { title: "チームに初版を共有する", status: "TODO" },
                    { title: "プロトタイプをレビューする", status: "DOING" },
                    { title: "キックオフの議事録を整理する", status: "DONE" },
                  ],
                },
              }
            : {}),
        },
      });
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
