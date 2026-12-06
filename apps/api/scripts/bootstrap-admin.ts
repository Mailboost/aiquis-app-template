// Initialize organizations created before OrgMember.role existed.
import { db } from "../src/infrastructure/database.js";
const args = process.argv.slice(2);
if (args.length !== 0 && args.length !== 2)
  throw new Error("Specify both organizationId and userId");
try {
  const orgs = await db.organization.findMany({
    where: { id: args[0], members: { none: { role: "ADMIN" } } },
    select: { id: true },
  });
  if (args.length && !orgs.length)
    throw new Error(
      "Organization does not exist or already has an administrator",
    );
  for (const { id: orgId } of orgs) {
    await db.$transaction(
      async (tx) => {
        const members = await tx.orgMember.findMany({ where: { orgId } });
        if (members.some((m) => m.role === "ADMIN")) return;
        let userId = args[1];
        if (!userId && members.length === 1) {
          const editor = await tx.projectMember.findFirst({
            where: {
              userId: members[0].userId,
              role: "EDITOR",
              project: { orgId },
            },
          });
          if (editor) userId = editor.userId;
        }
        if (!userId) {
          console.warn(
            "Select an initial administrator for organization",
            orgId,
          );
          return;
        }
        if (!members.some((m) => m.userId === userId))
          throw new Error(
            "The selected user must already belong to the organization",
          );
        await tx.orgMember.update({
          where: { orgId_userId: { orgId, userId } },
          data: { role: "ADMIN" },
        });
        await tx.adminEvent.create({
          data: {
            orgId,
            actorId: "migration",
            action: "member.role",
            target: userId,
            detail: "MEMBER → ADMIN",
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
  }
} finally {
  await db.$disconnect();
}
