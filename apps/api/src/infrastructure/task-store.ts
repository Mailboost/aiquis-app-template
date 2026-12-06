import { type Prisma, type Task } from "@prisma/client";
import { db } from "./database.js";
import { findRole } from "./projects.js";
import { AppError, type TaskInput } from "../domain/task.js";

function taskStore(
  tx: Prisma.TransactionClient,
  userId: string,
  projectId: string,
) {
  return {
    role: () => findRole(tx, projectId, userId),
    list: () =>
      tx.task.findMany({
        where: { projectId },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      }),
    history: () =>
      tx.audit.findMany({
        where: { projectId },
        orderBy: [{ at: "desc" }, { id: "desc" }],
        take: 50,
      }),
    async get(id: string) {
      const row = await tx.task.findFirst({ where: { projectId, id } });
      if (!row) throw new AppError(404, "タスクが見つかりません");
      return row;
    },
    add: (input: TaskInput) =>
      tx.task.create({ data: { projectId, ...input } }),
    async update(id: string, version: number, patch: Partial<TaskInput>) {
      const result = await tx.task.updateMany({
        where: { id, projectId, version },
        data: { ...patch, version: { increment: 1 } },
      });
      if (!result.count)
        throw new AppError(
          409,
          "別の変更があります。最新のタスクを開き直してください",
        );
      return tx.task.findUniqueOrThrow({ where: { id } });
    },
    async remove(id: string, version: number) {
      const result = await tx.task.deleteMany({
        where: { id, projectId, version },
      });
      if (!result.count)
        throw new AppError(
          409,
          "別の変更があります。最新のタスクを開き直してください",
        );
    },
    log: (action: string, before: Task | null, after: Task | null) =>
      tx.audit.create({
        data: {
          userId,
          projectId,
          taskId: (after ?? before)!.id,
          action,
          beforeStatus: before?.status,
          afterStatus: after?.status,
        },
      }),
  };
}
export function withTaskStore<T>(
  userId: string,
  projectId: string,
  run: (store: ReturnType<typeof taskStore>) => Promise<T>,
) {
  return db.$transaction((tx) => run(taskStore(tx, userId, projectId)), {
    isolationLevel: "RepeatableRead",
  });
}
