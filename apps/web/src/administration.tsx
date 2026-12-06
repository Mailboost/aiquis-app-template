import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Table } from "@astryxdesign/core/Table";
import { Plus } from "lucide-react";
import { Dialog } from "./dialog";
import { request, type Role } from "./client";

export const adminSections = {
  organization: "組織",
  users: "ユーザー",
  projects: "プロジェクト",
  permissions: "権限",
};
export type AdminView = keyof typeof adminSections;
export type Org = { id: string; name: string; role: "ADMIN" | "MEMBER" };
type Member = { userId: string; displayName: string | null; role: Org["role"] };
type Project = {
  id: string;
  name: string;
  members: { userId: string; role: Role }[];
};
type Event = {
  id: string;
  at: string;
  actorId: string;
  target: string;
  action: string;
  detail: string;
};
type Overview = {
  id: string;
  name: string;
  members: Member[];
  projects: Project[];
  adminEvents: Event[];
};
const actions: Record<string, string> = {
  "organization.created": "組織作成",
  "organization.renamed": "組織名変更",
  "member.added": "所属追加",
  "member.renamed": "表示名変更",
  "member.removed": "所属解除",
  "member.role": "組織ロール変更",
  "project.created": "プロジェクト作成",
  "project.renamed": "プロジェクト名変更",
  "project.role": "プロジェクト権限変更",
};
const field =
  "min-w-0 max-w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-primary";
type Write = { path: string; method: string; body?: unknown };
type Edit = {
  title: string;
  path: string;
  method: string;
  name: string;
  userIdInput?: boolean;
  removeName?: string;
  newOrg?: boolean;
};
const organizationRoles = { ADMIN: "組織管理者", MEMBER: "一般メンバー" };
const projectRoles = { NONE: "未参加", VIEWER: "閲覧者", EDITOR: "編集者" };

function RoleSelect({
  value,
  options,
  label,
  disabled,
  onSave,
}: {
  value: string;
  options: Record<string, string>;
  label: string;
  disabled: boolean;
  onSave: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(draft);
      }}
    >
      <select
        aria-label={label}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className={field}
      >
        {Object.entries(options).map(([v, name]) => (
          <option key={v} value={v}>
            {name}
          </option>
        ))}
      </select>
      <Button
        type="submit"
        label="保存"
        size="sm"
        isDisabled={value === draft || disabled}
      />
    </form>
  );
}
function EditForm({
  edit,
  pending,
  save,
}: {
  edit: Edit;
  pending: boolean;
  save: (body?: unknown) => void;
}) {
  const [name, setName] = useState(edit.name),
    [id, setId] = useState("");
  if (edit.removeName)
    return (
      <div className="grid gap-5">
        <p>
          「{edit.removeName}
          」の組織所属と、この組織内の全プロジェクト権限を解除します。
        </p>
        <Button
          label="所属解除を確定"
          isDisabled={pending}
          onClick={() => save()}
        />
      </div>
    );
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save(edit.userIdInput ? { userId: id.trim(), name } : { name });
      }}
    >
      {edit.userIdInput && (
        <TextInput
          label="ユーザーID"
          description="相手が初回ログイン後、右上のアカウントメニューで確認できるIDです。"
          value={id}
          onChange={setId}
        />
      )}
      <TextInput
        label={edit.userIdInput ? "組織内の表示名" : "名称"}
        value={name}
        onChange={setName}
      />
      <Button
        label="保存"
        type="submit"
        variant="primary"
        isDisabled={
          pending ||
          !name.trim() ||
          name.trim().length > 80 ||
          (edit.userIdInput && !id.trim())
        }
      />
    </form>
  );
}

export function Administration({
  org,
  organizations,
  view,
  userId,
  selectOrg,
}: {
  org: Org;
  organizations: Org[];
  view: AdminView;
  userId: string;
  selectOrg: (id: string) => void;
}) {
  const cache = useQueryClient(),
    base = "/organizations/" + org.id;
  const query = useQuery({
    queryKey: ["org-admin", userId, org.id],
    queryFn: () => request<Overview>(base + "/admin"),
    enabled: org.role === "ADMIN",
  });
  const [edit, setEdit] = useState<Edit | null>(null),
    [chosen, setChosen] = useState("");
  const mutation = useMutation({
    mutationFn: ({ path, method, body }: Write) =>
      request<{ id?: string }>(path, method, body),
    onSuccess: async (result) => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["organizations", userId] }),
        cache.invalidateQueries({ queryKey: ["projects", userId] }),
        cache.invalidateQueries({ queryKey: ["org-admin", userId, org.id] }),
        cache.invalidateQueries({ queryKey: ["sales", userId] }),
        cache.invalidateQueries({ queryKey: ["sales-history", userId] }),
      ]);
      if (edit?.newOrg && result.id) selectOrg(result.id);
      setEdit(null);
    },
    onError: () => {
      void query.refetch();
    },
  });
  function open(options: Edit) {
    mutation.reset();
    setEdit(options);
  }
  if (org.role !== "ADMIN")
    return <p role="alert">組織管理者の権限が必要です。</p>;
  if (query.isPending) return <p>読み込み中…</p>;
  if (query.error) return <p role="alert">{query.error.message}</p>;
  const data = query.data;
  const member =
    data.members.find((m) => m.userId === chosen) ??
    data.members.find((m) => m.userId === userId) ??
    data.members[0];
  const memberName = (m: Member) =>
    m.displayName ?? (m.userId === userId ? "自分" : m.userId);
  const add: Record<Exclude<AdminView, "permissions">, Edit> = {
    organization: {
      title: "組織を作成",
      path: "/organizations",
      method: "POST",
      name: "",
      newOrg: true,
    },
    users: {
      title: "ユーザーを追加",
      path: base + "/members",
      method: "POST",
      name: "",
      userIdInput: true,
    },
    projects: {
      title: "プロジェクトを作成",
      path: base + "/projects",
      method: "POST",
      name: "",
    },
  };
  return (
    <>
      <header className="mb-7 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="mb-2 text-sm text-secondary">{org.name} / 管理</p>
          <h1 className="text-3xl font-bold">{adminSections[view]}</h1>
        </div>
        {view !== "permissions" && (
          <Button
            label={add[view].title}
            variant="primary"
            icon={<Plus size={15} />}
            onClick={() => open(add[view])}
          />
        )}
      </header>
      {view === "organization" && (
        <div className="grid gap-7">
          <section className="grid gap-4 rounded-lg border border-border p-5">
            <label className="grid max-w-sm gap-2 text-sm">
              管理する組織
              <select
                className={field}
                value={org.id}
                onChange={(e) => selectOrg(e.target.value)}
              >
                {organizations
                  .filter((o) => o.role === "ADMIN")
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
              </select>
            </label>
            <div className="flex flex-wrap items-center gap-4">
              <span>
                {data.members.length} ユーザー · {data.projects.length}{" "}
                プロジェクト
              </span>
              <Button
                label="組織名を変更"
                onClick={() =>
                  open({
                    title: "組織名を変更",
                    path: base,
                    method: "PATCH",
                    name: data.name,
                  })
                }
              />
            </div>
          </section>
          <section>
            <h2 className="mb-3 text-lg font-semibold">管理操作の履歴</h2>
            <div className="overflow-x-auto">
              <div className="min-w-[540px]">
                <Table<Event>
                  data={data.adminEvents}
                  emptyState={
                    <p className="p-4">管理操作の履歴はありません。</p>
                  }
                  columns={[
                    {
                      key: "at",
                      header: "日時",
                      renderCell: (e) => new Date(e.at).toLocaleString("ja-JP"),
                    },
                    {
                      key: "action",
                      header: "操作",
                      renderCell: (e) => actions[e.action] ?? e.action,
                    },
                    {
                      key: "target",
                      header: "対象",
                      renderCell: (e) =>
                        data.members.find((m) => m.userId === e.target)
                          ?.displayName ??
                        data.projects.find((p) => p.id === e.target)?.name ??
                        (e.target === org.id ? data.name : e.target),
                    },
                    { key: "detail", header: "変更内容" },
                    {
                      key: "actorId",
                      header: "実行者",
                      renderCell: (e) =>
                        data.members.find((m) => m.userId === e.actorId)
                          ?.displayName ??
                        (e.actorId === userId ? "自分" : e.actorId),
                    },
                  ]}
                />
              </div>
            </div>
          </section>
        </div>
      )}
      {view === "users" && (
        <div className="overflow-x-auto">
          <div className="min-w-[520px]">
            <Table<Member>
              data={data.members}
              columns={[
                {
                  key: "displayName",
                  header: "ユーザー",
                  renderCell: (m) => (
                    <div>
                      <strong>{memberName(m)}</strong>
                      <small className="block text-secondary">{m.userId}</small>
                    </div>
                  ),
                },
                {
                  key: "role",
                  header: "組織ロール",
                  renderCell: (m) => organizationRoles[m.role],
                },
                {
                  key: "actions",
                  header: "操作",
                  renderCell: (m) => (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        label="表示名を変更"
                        onClick={() =>
                          open({
                            title: "表示名を変更",
                            path: base + "/members/" + m.userId,
                            method: "PATCH",
                            name: m.displayName ?? "",
                          })
                        }
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        label="所属解除"
                        onClick={() =>
                          open({
                            title: "所属解除",
                            path: base + "/members/" + m.userId,
                            method: "DELETE",
                            name: "",
                            removeName: memberName(m),
                          })
                        }
                      />
                    </div>
                  ),
                },
              ]}
            />
          </div>
        </div>
      )}
      {view === "projects" && (
        <Table<Project>
          data={data.projects}
          emptyState={<p className="p-5">プロジェクトを作成してください。</p>}
          columns={[
            { key: "name", header: "プロジェクト名" },
            {
              key: "members",
              header: "参加人数",
              renderCell: (p) => p.members.length,
            },
            {
              key: "actions",
              header: "操作",
              renderCell: (p) => (
                <Button
                  label="名称を変更"
                  size="sm"
                  onClick={() =>
                    open({
                      title: "プロジェクト名を変更",
                      path: base + "/projects/" + p.id,
                      method: "PATCH",
                      name: p.name,
                    })
                  }
                />
              ),
            },
          ]}
        />
      )}
      {view === "permissions" && member && (
        <div className="grid gap-6">
          <label className="grid max-w-sm gap-2 text-sm">
            対象ユーザー
            <select
              className={field}
              value={member.userId}
              onChange={(e) => {
                setChosen(e.target.value);
                mutation.reset();
              }}
            >
              {data.members.map((m) => (
                <option value={m.userId} key={m.userId}>
                  {memberName(m)}
                </option>
              ))}
            </select>
          </label>
          <section className="rounded-lg border border-border p-4">
            <h2 className="mb-3 font-semibold">組織ロール</h2>
            <RoleSelect
              key={member.userId + member.role}
              value={member.role}
              options={organizationRoles}
              label="組織ロール"
              disabled={mutation.isPending}
              onSave={(role) =>
                mutation.mutate({
                  path: base + "/members/" + member.userId + "/role",
                  method: "PUT",
                  body: { role },
                })
              }
            />
          </section>
          <section>
            <h2 className="mb-3 font-semibold">プロジェクト権限</h2>
            <Table<Project>
              data={data.projects}
              emptyState={
                <p className="p-4">プロジェクトを先に作成してください。</p>
              }
              columns={[
                { key: "name", header: "プロジェクト" },
                {
                  key: "role",
                  header: "業務データへのアクセス",
                  renderCell: (p) => {
                    const role =
                      p.members.find((m) => m.userId === member.userId)?.role ??
                      "NONE";
                    return (
                      <RoleSelect
                        key={p.id + member.userId + role}
                        value={role}
                        options={projectRoles}
                        label={p.name + "の権限"}
                        disabled={mutation.isPending}
                        onSave={(value) =>
                          mutation.mutate({
                            path:
                              base +
                              "/projects/" +
                              p.id +
                              "/members/" +
                              member.userId,
                            method: "PUT",
                            body: { role: value === "NONE" ? null : value },
                          })
                        }
                      />
                    );
                  },
                },
              ]}
            />
          </section>
        </div>
      )}
      {mutation.error && !edit && (
        <p role="alert" className="mt-3 text-red-300">
          {mutation.error.message}
        </p>
      )}
      {edit && (
        <Dialog
          title={edit.title}
          onClose={() => {
            if (!mutation.isPending) setEdit(null);
          }}
        >
          <EditForm
            edit={edit}
            pending={mutation.isPending}
            save={(body) =>
              mutation.mutate({ path: edit.path, method: edit.method, body })
            }
          />
          {mutation.error && (
            <p role="alert" className="mt-3 text-red-300">
              {mutation.error.message}
            </p>
          )}
        </Dialog>
      )}
    </>
  );
}
