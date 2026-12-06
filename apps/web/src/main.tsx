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
      <main className="grid min-h-screen place-items-center bg-teal-950 p-6">
        <section className="w-full max-w-md rounded-3xl bg-stone-50 p-9">
          <p className="text-sm font-semibold text-teal-700">AIQUIS Projects</p>
          <h1 className="my-5 text-3xl font-semibold">
            ワークスペースにログイン
          </h1>
          <a
            className="block rounded-xl bg-teal-800 p-3 text-center text-white"
            href="/api/auth/login"
          >
            AIQUIS IdPでログイン
          </a>
          {session.data.demo && (
            <div className="mt-3">
              <Button
                label="ローカルデモを開く"
                isDisabled={auth.isPending}
                onClick={() => auth.mutate("demo")}
              />
            </div>
          )}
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
    <div className="min-h-screen bg-stone-50 text-slate-900">
      <header className="flex h-16 items-center justify-between border-b border-teal-800 bg-teal-950 px-5 text-white sm:px-9">
        <span className="text-lg font-bold tracking-tight">
          AIQUIS <span className="font-normal text-teal-200">/ Projects</span>
        </span>
        <button
          onClick={logout}
          className="text-sm text-teal-100 hover:underline"
        >
          ログアウト
        </button>
      </header>
      {authError && <p role="alert">{authError}</p>}
      <div className="mx-auto grid max-w-[1700px] md:grid-cols-[235px_minmax(0,1fr)]">
        <aside className="border-b border-stone-200 p-5 md:min-h-[calc(100vh-4rem)] md:border-r md:bg-white">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-600">
              プロジェクト
            </h2>
            {project && (
              <button
                aria-label="プロジェクトを作成"
                className="rounded px-2 text-xl hover:bg-teal-50"
                onClick={() => {
                  create.reset();
                  setAdding(true);
                }}
              >
                ＋
              </button>
            )}
          </div>
          <nav aria-label="プロジェクト">
            {list.data?.map((p) => (
              <button
                key={p.id}
                aria-current={p.id === project?.id ? "page" : undefined}
                onClick={() => select(p.id)}
                className={
                  "mb-1 block w-full break-words rounded-lg px-3 py-2 text-left text-sm " +
                  (p.id === project?.id
                    ? "bg-teal-100 font-semibold text-teal-950"
                    : "hover:bg-stone-100")
                }
              >
                {p.name}
              </button>
            ))}
          </nav>
        </aside>
        <main className="min-w-0 p-5 lg:p-9">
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
      </div>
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
  <QueryClientProvider client={cache}>
    <RouterProvider router={router} />
  </QueryClientProvider>,
);
