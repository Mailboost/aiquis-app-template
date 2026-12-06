import { z } from "zod";

export const taskStatus = z.enum(["TODO", "DOING", "DONE"]);
export const taskInput = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().max(4000),
  status: taskStatus,
});
export const patchInput = taskInput
  .partial()
  .refine((v) => Object.keys(v).length > 0);
export type TaskInput = z.infer<typeof taskInput>;
export class AppError extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}
export function requireEditor(role: string) {
  if (role !== "EDITOR")
    throw new AppError(403, "このプロジェクトの編集権限が必要です");
}
