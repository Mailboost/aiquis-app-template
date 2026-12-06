import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, TaskForm } from "./dialog";
import {
  request,
  states,
  labels,
  type Task,
  type Status,
  type Project,
  type Role,
  type Event,
  type Draft,
} from "./client";

type View = "board" | "table" | "history";
type Edit = { task?: Task; status: Status };
const dots = {
  TODO: "bg-stone-400",
  DOING: "bg-amber-500",
  DONE: "bg-emerald-600",
};
const band = {
  TODO: "border-t-stone-400",
  DOING: "border-t-amber-500",
  DONE: "border-t-emerald-600",
};
export function TaskBoard({
  project,
  view,
  changeView,
  userId,
}: {
  project: Project;
  view: View;
  changeView: (v: View) => void;
  userId: string;
}) {
  const path = "/projects/" + project.id;
  const tasks = useQuery({
    queryKey: ["board", userId, project.id],
    queryFn: () => request<{ role: Role; tasks: Task[] }>(path + "/tasks"),
  });
  const editor = tasks.data?.role === "EDITOR";
  const events = useQuery({
    queryKey: ["history", userId, project.id],
    queryFn: () => request<Event[]>(path + "/history"),
    enabled: view === "history" && editor,
  });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [edit, setEdit] = useState<Edit | null>(null),
    [filter, setFilter] = useState("");
  const mutation = useMutation({
    mutationFn: ({ task, patch }: { task?: Task; patch: Partial<Draft> }) =>
      task
        ? request(path + "/tasks/" + task.id, "PATCH", {
            version: task.version,
            patch,
          })
        : request(path + "/tasks", "POST", patch),
    onSuccess: async () => {
      setEdit(null);
      await tasks.refetch();
      if (view === "history") await events.refetch();
    },
    onError: () => {
      void tasks.refetch();
    },
  });
  const deletion = useMutation({
    mutationFn: (task: Task) =>
      request(path + "/tasks/" + task.id, "DELETE", { version: task.version }),
    onSuccess: async () => {
      setEdit(null);
      await tasks.refetch();
    },
    onError: () => {
      void tasks.refetch();
    },
  });
  function open(value: Edit) {
    mutation.reset();
    deletion.reset();
    setConfirmDelete(false);
    setEdit(value);
  }
  const rows = tasks.data?.tasks ?? [];
  const visible = rows.filter((t) =>
    t.title.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  const tabNames = { board: "ボード", table: "表", history: "更新履歴" };
  return (
    <>
      <div className="text-sm text-slate-500">{project.org.name}</div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
        <h1 className="break-words text-3xl font-semibold tracking-tight">
          {project.name}
        </h1>
        {editor && (
          <Button
            variant="primary"
            label="＋ タスクを追加"
            onClick={() => open({ status: "TODO" })}
          />
        )}
      </div>
      <div className="my-6 flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3">
        <nav aria-label="表示形式" className="flex gap-1">
          {(["board", "table", ...(editor ? ["history"] : [])] as View[]).map(
            (v) => (
              <button
                key={v}
                onClick={() => changeView(v)}
                aria-current={v === view ? "page" : undefined}
                className={
                  "rounded-lg px-3 py-2 text-sm " +
                  (v === view
                    ? "bg-slate-800 text-white"
                    : "text-slate-600 hover:bg-stone-200")
                }
              >
                {tabNames[v]}
              </button>
            ),
          )}
        </nav>
        {view !== "history" && (
          <input
            type="search"
            aria-label="タスクを検索"
            placeholder="タスクを検索"
            className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        )}
      </div>
      {tasks.isPending ? (
        <p>読み込み中…</p>
      ) : tasks.error ? (
        <p role="alert">{tasks.error.message}</p>
      ) : view === "history" ? (
        !editor ? (
          <p>履歴の閲覧権限がありません。</p>
        ) : events.error ? (
          <p role="alert">{events.error.message}</p>
        ) : events.isPending ? (
          <p>読み込み中…</p>
        ) : (
          <ul className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white px-5">
            {events.data.length === 0 && (
              <li className="py-4">まだ更新履歴はありません。</li>
            )}
            {events.data.map((e) => (
              <li key={e.id} className="grid gap-1 py-4">
                <strong>
                  {e.action === "task.created"
                    ? "タスク作成"
                    : e.action === "task.deleted"
                      ? "タスク削除"
                      : "タスク更新"}{" "}
                  · {rows.find((t) => t.id === e.taskId)?.title ?? e.taskId}
                </strong>
                <span className="text-sm text-slate-600">
                  {e.beforeStatus &&
                    labels[e.beforeStatus] + (e.afterStatus ? " → " : "")}
                  {e.afterStatus && labels[e.afterStatus]} ·{" "}
                  {userId === e.userId ? "自分" : e.userId} ·{" "}
                  {new Date(e.at).toLocaleString("ja-JP")}
                </span>
              </li>
            ))}
          </ul>
        )
      ) : view === "table" ? (
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-stone-100 text-slate-600">
              <tr>
                <th className="p-3">タスク名</th>
                <th className="p-3">状態</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((t) => (
                <tr key={t.id} className="border-t border-stone-200">
                  <td className="p-3">
                    <button
                      className="text-left font-medium hover:underline"
                      onClick={() => open({ task: t, status: t.status })}
                    >
                      {t.title}
                    </button>
                  </td>
                  <td className="whitespace-nowrap p-3">{labels[t.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!visible.length && (
            <p className="p-4">該当するタスクはありません。</p>
          )}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {states.map((status) => {
            const items = visible.filter((t) => t.status === status);
            return (
              <section
                key={status}
                aria-label={labels[status]}
                onDragOver={(e) => {
                  if (editor) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const task = rows.find(
                    (t) => t.id === e.dataTransfer.getData("text/plain"),
                  );
                  if (
                    editor &&
                    task &&
                    task.status !== status &&
                    !mutation.isPending
                  )
                    mutation.mutate({ task, patch: { status } });
                }}
                className={
                  "min-h-44 rounded-xl border border-stone-200 border-t-4 bg-stone-100 p-3 lg:min-h-80 " +
                  band[status]
                }
              >
                <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
                  <span className={"h-2 w-2 rounded-full " + dots[status]} />
                  {labels[status]}
                  <span className="text-xs text-slate-500">{items.length}</span>
                </h2>
                {items.map((t) => (
                  <button
                    key={t.id}
                    draggable={editor}
                    onDragStart={(e) =>
                      e.dataTransfer.setData("text/plain", t.id)
                    }
                    onClick={() => open({ task: t, status })}
                    className="mb-2 block w-full rounded-lg border border-stone-200 bg-white p-4 text-left shadow-sm hover:border-teal-500"
                  >
                    <strong className="break-words text-sm">{t.title}</strong>
                    {t.description && (
                      <span className="mt-2 line-clamp-2 break-words text-xs text-slate-500">
                        {t.description}
                      </span>
                    )}
                  </button>
                ))}
                {editor && (
                  <button
                    className="w-full rounded-lg p-2 text-left text-sm text-slate-600 hover:bg-white"
                    onClick={() => open({ status })}
                  >
                    ＋ 追加
                  </button>
                )}
              </section>
            );
          })}
        </div>
      )}
      {!edit && mutation.error && <p role="alert">{mutation.error.message}</p>}
      {edit && (
        <Dialog
          title={
            edit.task
              ? editor
                ? "タスクを編集"
                : "タスクの詳細"
              : "タスクを追加"
          }
          onClose={() => setEdit(null)}
        >
          <TaskForm
            initial={
              edit.task ?? { title: "", description: "", status: edit.status }
            }
            readOnly={!editor}
            pending={mutation.isPending}
            error={mutation.error?.message ?? deletion.error?.message ?? ""}
            save={(patch) => mutation.mutate({ task: edit.task, patch })}
          />
          {editor && edit.task && (
            <div className="mt-5 border-t border-stone-200 pt-3">
              {confirmDelete ? (
                <div className="flex flex-wrap items-center gap-3">
                  <span>このタスクを削除しますか？</span>
                  <button
                    disabled={deletion.isPending}
                    className="text-red-700"
                    onClick={() => deletion.mutate(edit.task!)}
                  >
                    削除を確定
                  </button>
                  <button onClick={() => setConfirmDelete(false)}>
                    キャンセル
                  </button>
                </div>
              ) : (
                <button
                  className="text-sm text-red-700"
                  onClick={() => setConfirmDelete(true)}
                >
                  タスクを削除
                </button>
              )}
            </div>
          )}
        </Dialog>
      )}
    </>
  );
}
