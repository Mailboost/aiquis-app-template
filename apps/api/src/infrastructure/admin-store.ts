import type { OrgRole, Prisma, Role } from "@prisma/client";
import { db } from "./database.js";
import { AppError } from "../domain/sales.js";

export function organizationsFor(userId: string) {
  return db.orgMember
    .findMany({
      where: { userId },
      select: { role: true, org: { select: { id: true, name: true } } },
      orderBy: [{ org: { name: "asc" } }, { orgId: "asc" }],
    })
    .then((rows) => rows.map(({ role, org }) => ({ ...org, role })));
}
export function createOrganization(userId: string, name: string) {
  return db.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: { name, members: { create: { userId, role: "ADMIN" } } },
      select: { id: true, name: true },
    });
    await tx.adminEvent.create({
      data: { orgId: org.id, actorId: userId, action: "organization.created", target: org.id, detail: name },
    });
    return org;
  });
}
function store(tx: Prisma.TransactionClient, orgId: string, actorId: string) {
  const memberKey = (userId: string) => ({ orgId_userId: { orgId, userId } });
  return {
    overview: () =>
      tx.organization.findUniqueOrThrow({
        where: { id: orgId },
        select: {
          id: true,
          name: true,
          members: {
            select: { userId: true, role: true, displayName: true },
            orderBy: { userId: "asc" },
          },
          projects: {
            select: {
              id: true,
              name: true,
              members: { select: { userId: true, role: true } },
            },
            orderBy: [{ name: "asc" }, { id: "asc" }],
          },
          adminEvents: {
            orderBy: [{ at: "desc" }, { id: "desc" }],
            take: 50,
            select: {
              id: true,
              at: true,
              action: true,
              actorId: true,
              target: true,
              detail: true,
            },
          },
        },
      }),
    renameOrg: (name: string) =>
      tx.organization.update({ where: { id: orgId }, data: { name } }),
    existingUser: (id: string) =>
      tx.user.findUnique({ where: { id }, select: { id: true } }),
    member: (id: string) => tx.orgMember.findUnique({ where: memberKey(id) }),
    adminCount: () => tx.orgMember.count({ where: { orgId, role: "ADMIN" } }),
    async add(userId: string, displayName: string) {
      await tx.projectMember.deleteMany({ where: { userId, project: { orgId } } });
      await tx.orgMember.create({ data: { userId, orgId, displayName } });
    },
    renameMember: (userId: string, displayName: string) =>
      tx.orgMember.update({ where: memberKey(userId), data: { displayName } }),
    orgRole: (userId: string, role: OrgRole) =>
      tx.orgMember.update({ where: memberKey(userId), data: { role } }),
    async remove(userId: string) {
      await tx.projectMember.deleteMany({
        where: { userId, project: { orgId } },
      });
      await tx.orgMember.delete({ where: memberKey(userId) });
    },
    project: (id: string) =>
      tx.project.findFirst({
        where: { id, orgId },
        select: { id: true, name: true },
      }),
    newProject: (name: string) =>
      tx.project.create({
        data: {
          name,
          orgId,
          members: { create: { userId: actorId, role: "EDITOR" } },
        },
        select: { id: true, name: true },
      }),
    renameProject: (id: string, name: string) =>
      tx.project.update({
        where: { id_orgId: { id, orgId } },
        data: { name },
        select: { id: true, name: true },
      }),
    projectMember: (projectId: string, userId: string) =>
      tx.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId } },
      }),
    async projectRole(projectId: string, userId: string, role: Role | null) {
      if (role === null)
        await tx.projectMember.deleteMany({ where: { projectId, userId } });
      else
        await tx.projectMember.upsert({
          where: { projectId_userId: { projectId, userId } },
          create: { projectId, userId, role },
          update: { role },
        });
    },
    audit: (action: string, target: string, detail: string) =>
      tx.adminEvent.create({
        data: { orgId, actorId, action, target, detail },
      }),
  };
}
export function withOrgAdmin<T>(
  actorId: string,
  orgId: string,
  run: (s: ReturnType<typeof store>) => Promise<T>,
) {
  return db.$transaction(
    async (tx) => {
      const member = await tx.orgMember.findUnique({
        where: { orgId_userId: { orgId, userId: actorId } },
        select: { role: true },
      });
      if (!member) throw new AppError(404, "組織が見つかりません");
      if (member.role !== "ADMIN")
        throw new AppError(403, "組織管理者の権限が必要です");
      return run(store(tx, orgId, actorId));
    },
    { isolationLevel: "Serializable" },
  );
}
