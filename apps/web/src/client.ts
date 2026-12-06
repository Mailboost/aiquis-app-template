export const states = ["TODO", "DOING", "DONE"] as const;
export type Status = (typeof states)[number];
export const labels: Record<Status, string> = {
  TODO: "未着手",
  DOING: "進行中",
  DONE: "完了",
};
export type Role = "EDITOR" | "VIEWER";
export type Project = {
  id: string;
  name: string;
  org: { id: string; name: string };
  role: Role;
};
export type Task = {
  id: string;
  title: string;
  description: string;
  status: Status;
  version: number;
};
export type Draft = Pick<Task, "title" | "description" | "status">;
export type Event = {
  id: string;
  taskId: string;
  userId: string;
  action: string;
  beforeStatus: Status | null;
  afterStatus: Status | null;
  at: string;
};
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  method = "GET",
  payload?: unknown,
): Promise<T> {
  const response = await fetch("/api" + path, {
    method,
    credentials: "same-origin",
    headers:
      payload === undefined
        ? undefined
        : { "Content-Type": "application/json" },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(response.status, body.error || "通信に失敗しました");
  }
  return response.json();
}
