import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Table, pixel } from "@astryxdesign/core/Table";
import { TextInput } from "@astryxdesign/core/TextInput";
import {
  Building2,
  Circle,
  CircleCheck,
  CircleDot,
  Columns3,
  GripVertical,
  History,
  ListTodo,
  Plus,
  Search,
  Table2,
} from "lucide-react";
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
const lanes = {
  TODO: {
    icon: Circle,
    surface: "bg-slate-50",
    ink: "text-slate-600",
    badge: "bg-slate-200",
  },
  DOING: {
    icon: CircleDot,
    surface: "bg-indigo-50/65",
    ink: "text-indigo-700",
    badge: "bg-indigo-100",
  },
  DONE: {
    icon: CircleCheck,
    surface: "bg-emerald-50/60",
    ink: "text-emerald-800",
    badge: "bg-emerald-100",
  },
};

function StatusLabel({ status }: { status: Status }) {
  const { icon: Mark, ink } = lanes[status];
  return (
    <span
      className={
        "inline-flex items-center gap-2 whitespace-nowrap font-semibold " + ink
      }
    >
      <Mark size={16} aria-hidden="true" />
      {labels[status]}
    </span>
  );
}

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
  const completed = rows.filter((t) => t.status === "DONE").length;
  return (
    <>
      <div className="flex items-center gap-2 text-sm text-secondary">
        <Building2 size={15} aria-hidden="true" />
        {project.org.name}
      </div>
      <div className="mt-3 mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <h1 className="min-w-0 break-words text-3xl font-bold tracking-tight sm:text-4xl">
          {project.name}
        </h1>
        {tasks.data && (
          <div className="w-full max-w-52">
            <div className="mb-2 flex justify-between gap-4 text-xs text-secondary">
              <span>完了したタスク</span>
              <span className="font-mono tabular-nums text-primary">
                {completed} / {rows.length}
              </span>
            </div>
            <ProgressBar
              label="タスクの完了率"
              isLabelHidden
              value={completed}
              max={Math.max(1, rows.length)}
            />
          </div>
        )}
      </div>
      <TabList
        value={view}
        onChange={(next) => changeView(next as View)}
        aria-label="表示形式"
        hasDivider
        size="lg"
      >
        <Tab value="board" label="ボード" icon={<Columns3 size={16} />} />
        <Tab value="table" label="表" icon={<Table2 size={16} />} />
        {editor && (
          <Tab value="history" label="更新履歴" icon={<History size={16} />} />
        )}
      </TabList>
      <div className="my-5 flex flex-wrap items-center justify-between gap-3">
        {view !== "history" && (
          <div className="min-w-40 flex-1 sm:max-w-72">
            <TextInput
              type="search"
              label="タスクを検索"
              isLabelHidden
              placeholder="タスクを検索"
              startIcon={<Search size={15} />}
              value={filter}
              onChange={setFilter}
              hasClear
              width="100%"
            />
          </div>
        )}
        {editor && (
          <div className="ml-auto">
            <Button
              variant="primary"
              icon={<Plus size={16} />}
              label="タスクを追加"
              onClick={() => open({ status: "TODO" })}
            />
          </div>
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
        <div className="overflow-hidden rounded-lg border border-border">
          <Table<Task>
            data={visible}
            emptyState={<p className="p-4">該当するタスクはありません。</p>}
            density="balanced"
            hasHover
            textOverflow="wrap"
            columns={[
              {
                key: "title",
                header: "タスク名",
                renderCell: (t) => (
                  <button
                    className="break-words text-left font-semibold hover:underline"
                    onClick={() => open({ task: t, status: t.status })}
                  >
                    {t.title}
                  </button>
                ),
              },
              {
                key: "status",
                header: "状態",
                width: pixel(115),
                renderCell: (t) => <StatusLabel status={t.status} />,
              },
            ]}
          />
        </div>
      ) : (
        <div className="grid items-stretch gap-4 md:grid-cols-3">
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
                  "min-w-0 rounded-xl border border-border p-3 sm:p-4 md:min-h-80 " +
                  lanes[status].surface
                }
              >
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-sm">
                    <StatusLabel status={status} />
                    <span
                      className={
                        "rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums " +
                        lanes[status].badge
                      }
                    >
                      {items.length}
                    </span>
                  </h2>
                  {editor && (
                    <Button
                      label={labels[status] + "にタスクを追加"}
                      tooltip={labels[status] + "にタスクを追加"}
                      variant="ghost"
                      size="sm"
                      icon={<Plus size={15} />}
                      isIconOnly
                      onClick={() => open({ status })}
                    />
                  )}
                </div>
                <div className="grid gap-2.5">
                  {items.map((t) => (
                    <ClickableCard
                      key={t.id}
                      label={t.title}
                      draggable={editor}
                      onDragStart={(e) =>
                        e.dataTransfer.setData("text/plain", t.id)
                      }
                      onClick={() => open({ task: t, status })}
                      padding={4}
                      elevation="low"
                    >
                      <div className="mb-3 flex items-center gap-1.5 text-xs text-secondary">
                        <ListTodo size={14} aria-hidden="true" />
                        <span title={t.id} className="font-mono">
                          #{t.id.slice(-6)}
                        </span>
                        {editor && (
                          <GripVertical
                            size={15}
                            aria-hidden="true"
                            className="ml-auto text-neutral-400"
                          />
                        )}
                      </div>
                      <strong className="block break-words text-[15px] leading-relaxed font-semibold">
                        {t.title}
                      </strong>
                      {t.description && (
                        <p className="mt-1.5 line-clamp-2 break-words text-sm text-secondary">
                          {t.description}
                        </p>
                      )}
                    </ClickableCard>
                  ))}
                  {!items.length && (
                    <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-secondary">
                      {filter.trim()
                        ? "該当するタスクはありません"
                        : "タスクはありません"}
                    </p>
                  )}
                </div>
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
