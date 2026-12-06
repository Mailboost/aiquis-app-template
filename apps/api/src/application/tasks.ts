import { withTaskStore } from "../infrastructure/task-store.js";
import { requireEditor, type TaskInput } from "../domain/task.js";

export function board(userId: string, projectId: string) {
  return withTaskStore(userId, projectId, async (store) => {
    const role = await store.role();
    return { role, tasks: await store.list() };
  });
}
export function history(userId: string, projectId: string) {
  return withTaskStore(userId, projectId, async (store) => {
    requireEditor(await store.role());
    return store.history();
  });
}
export function addTask(userId: string, projectId: string, input: TaskInput) {
  return withTaskStore(userId, projectId, async (store) => {
    requireEditor(await store.role());
    const task = await store.add(input);
    await store.log("task.created", null, task);
    return task;
  });
}
export function updateTask(
  userId: string,
  projectId: string,
  id: string,
  version: number,
  patch: Partial<TaskInput>,
) {
  return withTaskStore(userId, projectId, async (store) => {
    requireEditor(await store.role());
    const before = await store.get(id);
    const after = await store.update(id, version, patch);
    await store.log("task.updated", before, after);
    return after;
  });
}
export function removeTask(
  userId: string,
  projectId: string,
  id: string,
  version: number,
) {
  return withTaskStore(userId, projectId, async (store) => {
    requireEditor(await store.role());
    const before = await store.get(id);
    await store.remove(id, version);
    await store.log("task.deleted", before, null);
  });
}
