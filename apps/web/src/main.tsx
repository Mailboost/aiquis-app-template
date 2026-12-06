import { createRoot } from "react-dom/client";
import { useState } from "react";
import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
  useQuery,
  useMutation,
} from "@tanstack/react-query";
import {
  createRouter,
  createRootRoute,
  createRoute,
  RouterProvider,
} from "@tanstack/react-router";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import { Selector } from "@astryxdesign/core/Selector";
import { ArrowRight, Columns3, Folder, LogOut, Plus } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { ApiError, request, type Project } from "./client";
import { Dialog } from "./dialog";
import { TaskBoard } from "./tasks";
import "./styles.css";

const cache = new QueryClient({
  defaultOptions: { queries: { retry: false } },
  queryCache: new QueryCache({
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401)
        void cache.invalidateQueries({ queryKey: ["session"] });
    },
  }),
});
type View = "board" | "table" | "history";
const root = createRootRoute();
const route = createRoute({
  getParentRoute: () => root,
  path: "/",
  validateSearch: (
    value: Record<string, unknown>,
  ): { project?: string; view: View } => ({
    project: typeof value.project === "string" ? value.project : undefined,
    view:
      value.view === "table" || value.view === "history" ? value.view : "board",
  }),
  component: App,
});
const router = createRouter({ routeTree: root.addChildren([route]) });
function Wordmark() {
  return (
    <div className="flex items-center gap-3 whitespace-nowrap">
      <span className="grid size-8 place-items-center rounded-lg bg-indigo-600 text-white">
        <Columns3 size={17} strokeWidth={2.5} aria-hidden="true" />
      </span>
      <span className="text-xl font-bold tracking-tight">AIQUIS</span>
      <span aria-hidden="true" className="h-4 w-px bg-neutral-300" />
      <span className="text-base text-secondary">Projects</span>
    </div>
  );
}
function App() {
  const session = useQuery({
    queryKey: ["session"],
    queryFn: () =>
      request<{ userId: string | null; demo: boolean }>("/session"),
  });
  const auth = useMutation({
    mutationFn: (action: "demo" | "logout") =>
      request("/auth/" + action, "POST"),
    onSuccess: async () => {
      cache.clear();
      await session.refetch();
    },
  });
  if (session.isPending) return <p className="p-8">読み込み中…</p>;
  if (session.error)
    return (
      <p role="alert" className="p-8">
        {session.error.message}
      </p>
    );
  if (!session.data.userId)
    return (
      <main className="grid min-h-dvh place-items-center bg-neutral-100 p-5">
        <section className="w-full max-w-md rounded-2xl border border-border bg-card p-7 shadow-sm sm:p-10">
          <Wordmark />
          <h1 className="mt-12 mb-6 text-2xl font-semibold tracking-tight">
            ワークスペースにログイン
          </h1>
          <div className="grid gap-3">
            <Button
              variant="primary"
              size="lg"
              width="100%"
              href="/api/auth/login"
              label="AIQUIS IdPでログイン"
              endContent={<ArrowRight size={16} />}
            />
            {session.data.demo && (
              <Button
                label="ローカルデモを開く"
                size="lg"
                width="100%"
                isDisabled={auth.isPending}
                onClick={() => auth.mutate("demo")}
              />
            )}
          </div>
          {auth.error && <p role="alert">{auth.error.message}</p>}
        </section>
      </main>
    );
  return (
    <Workspace
      key={session.data.userId}
      userId={session.data.userId}
      logout={() => auth.mutate("logout")}
      authError={auth.error?.message}
    />
  );
}
function Workspace({
  userId,
  logout,
  authError,
}: {
  userId: string;
  logout: () => void;
  authError?: string;
}) {
  const list = useQuery({
    queryKey: ["projects", userId],
    queryFn: () => request<Project[]>("/projects"),
  });
  const search = route.useSearch(),
    navigate = route.useNavigate();
  const [adding, setAdding] = useState(false),
    [name, setName] = useState("");
  const project =
    list.data?.find((p) => p.id === search.project) ?? list.data?.[0];
  function select(id: string, view: View = "board") {
    void navigate({ search: { project: id, view } });
  }
  const create = useMutation({
    mutationFn: () =>
      request<{ id: string }>("/projects", "POST", {
        orgId: project!.org.id,
        name,
      }),
    onSuccess: async (p) => {
      await list.refetch();
      select(p.id);
      setAdding(false);
      setName("");
    },
  });
  return (
    <div className="min-h-dvh bg-white text-primary">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 sm:px-8 xl:px-12">
          <Wordmark />
          <div className="order-last flex w-full min-w-0 items-center gap-2 border-t border-border pt-3 sm:order-none sm:w-auto sm:max-w-md sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
            {project && (
              <>
                <div className="min-w-0 flex-1 sm:w-64">
                  <Selector
                    label="プロジェクトを選択"
                    isLabelHidden
                    width="100%"
                    startIcon={<Folder size={15} />}
                    value={project.id}
                    options={(list.data ?? []).map((p) => ({
                      value: p.id,
                      label: p.name,
                    }))}
                    onChange={(id) => select(id)}
                  />
                </div>
                <Button
                  label="プロジェクトを作成"
                  tooltip="プロジェクトを作成"
                  variant="ghost"
                  isIconOnly
                  icon={<Plus size={16} />}
                  onClick={() => {
                    create.reset();
                    setAdding(true);
                  }}
                />
              </>
            )}
          </div>
          <div className="ml-auto">
            <Button
              label="ログアウト"
              icon={<LogOut size={15} />}
              variant="ghost"
              onClick={logout}
            />
          </div>
        </div>
      </header>
      {authError && <p role="alert">{authError}</p>}
      <main className="mx-auto max-w-[1600px] px-5 pt-8 pb-12 sm:px-8 sm:pt-12 xl:px-12">
        {list.isPending ? (
          <p>読み込み中…</p>
        ) : list.error ? (
          <p role="alert">{list.error.message}</p>
        ) : project ? (
          <TaskBoard
            key={project.id}
            project={project}
            view={search.view}
            changeView={(v) => select(project.id, v)}
            userId={userId}
          />
        ) : (
          <p>参加しているプロジェクトはありません。</p>
        )}
      </main>
      {adding && (
        <Dialog title="プロジェクトを作成" onClose={() => setAdding(false)}>
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
          >
            <TextInput label="プロジェクト名" value={name} onChange={setName} />
            {create.error && <p role="alert">{create.error.message}</p>}
            <Button
              type="submit"
              label="作成"
              isDisabled={
                !name.trim() || name.trim().length > 80 || create.isPending
              }
            />
          </form>
        </Dialog>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <Theme theme={neutralTheme} mode="light">
    <QueryClientProvider client={cache}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </Theme>,
);
