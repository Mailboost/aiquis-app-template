import type { OrgRole, Role } from "@prisma/client";
import { AppError } from "@aiquis/kit/runtime";
import { withOrgAdmin } from "./store.ts";

export { createOrganization, organizationsFor } from "./store.ts";

export function adminOverview(actor: string, org: string) {
  return withOrgAdmin(actor, org, (s) => s.overview());
}
export function renameOrganization(actor: string, org: string, name: string) {
  return withOrgAdmin(actor, org, async (s) => {
    await s.renameOrg(name);
    await s.audit("organization.renamed", org, name);
  });
}
export function createProject(actor: string, org: string, name: string) {
  return withOrgAdmin(actor, org, async (s) => {
    const p = await s.newProject(name);
    await s.audit("project.created", p.id, name);
    return p;
  });
}
export function renameProject(
  actor: string,
  org: string,
  id: string,
  name: string,
) {
  return withOrgAdmin(actor, org, async (s) => {
    if (!(await s.project(id)))
      throw new AppError(404, "プロジェクトが見つかりません");
    await s.renameProject(id, name);
    await s.audit("project.renamed", id, name);
  });
}
export function addMember(
  actor: string,
  org: string,
  userId: string,
  name: string,
) {
  return withOrgAdmin(actor, org, async (s) => {
    if (!(await s.existingUser(userId)))
      throw new AppError(404, "登録済みのユーザーIDを確認してください");
    if (await s.member(userId))
      throw new AppError(409, "すでに組織に所属しています");
    await s.add(userId, name);
    await s.audit("member.added", userId, name);
  });
}
export type MemberChange =
  | { kind: "name"; name: string }
  | { kind: "role"; role: OrgRole }
  | { kind: "remove" };
export function changeMember(
  actor: string,
  org: string,
  id: string,
  change: MemberChange,
) {
  return withOrgAdmin(actor, org, async (s) => {
    const member = await s.member(id);
    if (!member) throw new AppError(404, "組織のユーザーが見つかりません");
    if (change.kind === "name") {
      await s.renameMember(id, change.name);
      await s.audit("member.renamed", id, change.name);
      return;
    }
    if (change.kind === "role" && change.role === member.role) return;
    if (member.role === "ADMIN" && (await s.adminCount()) <= 1)
      throw new AppError(409, "組織には少なくとも1人の管理者が必要です");
    if (change.kind === "remove") {
      await s.remove(id);
      await s.audit("member.removed", id, member.displayName ?? id);
    } else {
      await s.orgRole(id, change.role);
      await s.audit("member.role", id, member.role + " → " + change.role);
    }
  });
}
export function grantProjectRole(
  actor: string,
  org: string,
  projectId: string,
  id: string,
  role: Role | null,
) {
  return withOrgAdmin(actor, org, async (s) => {
    const project = await s.project(projectId);
    if (!project || !(await s.member(id)))
      throw new AppError(
        404,
        "対象のプロジェクトまたはユーザーが見つかりません",
      );
    const before = await s.projectMember(projectId, id);
    if ((before?.role ?? null) === role) return;
    await s.projectRole(projectId, id, role);
    await s.audit(
      "project.role",
      id,
      project.name +
        " (" +
        project.id +
        ") " +
        (before?.role ?? "NONE") +
        " → " +
        (role ?? "NONE"),
    );
  });
}
