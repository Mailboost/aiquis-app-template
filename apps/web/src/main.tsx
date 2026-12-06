import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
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
import { Drawer } from "@astryxdesign/core/Drawer";
import {
  SideNav,
  SideNavItem,
  SideNavSection,
} from "@astryxdesign/core/SideNav";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import {
  ArrowRight,
  Folder,
  Boxes,
  BookUser,
  ReceiptText,
  History,
  LogOut,
  Menu,
  Plus,
  X,
} from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { ApiError, request, sections, type View, type Project } from "./client";
import { Dialog } from "./dialog";
import { SalesWorkspace } from "./sales";
import logo from "./assets/aiquis-logo.png";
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
const icons = {
  orders: ReceiptText,
  customers: BookUser,
  products: Boxes,
  history: History,
};
const root = createRootRoute();
const route = createRoute({
  getParentRoute: () => root,
  path: "/",
  validateSearch: (
    value: Record<string, unknown>,
  ): { project?: string; view: View } => ({
    project: typeof value.project === "string" ? value.project : undefined,
    view:
      value.view === "products" ||
      value.view === "customers" ||
      value.view === "history"
        ? value.view
        : "orders",
  }),
  component: App,
});
const router = createRouter({ routeTree: root.addChildren([route]) });
function Wordmark() {
  return (
    <div className="flex items-center gap-3 whitespace-nowrap bg-neutral-950 px-4 py-4 text-white">
      <img
        src={logo}
        alt="AIQUIS"
        width={480}
        height={106}
        className="h-auto w-24"
      />
      <span aria-hidden="true" className="h-4 w-px bg-neutral-600" />
      <span className="text-sm font-medium text-neutral-200">販売管理</span>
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
          <div className="w-fit overflow-hidden rounded-lg">
            <Wordmark />
          </div>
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
  const desktop = useMediaQuery("(min-width: 64rem)");
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (desktop) setMenuOpen(false);
  }, [desktop]);
  const project =
    list.data?.find((p) => p.id === search.project) ?? list.data?.[0];
  function select(id: string, view: View = "orders") {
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
  const sidebar = (
    <SideNav
      aria-label="プロジェクトナビゲーション"
      className="w-full"
      header={
        <div className="flex items-center justify-between overflow-hidden rounded-lg bg-neutral-950">
          <Wordmark />
          {!desktop && (
            <button
              aria-label="メニューを閉じる"
              onClick={() => setMenuOpen(false)}
              className="mr-2 rounded p-2 text-white hover:bg-neutral-800"
            >
              <X size={18} />
            </button>
          )}
        </div>
      }
      footer={
        <SideNavItem
          label="ログアウト"
          icon={<LogOut size={16} />}
          onClick={logout}
        />
      }
    >
      {project && (
        <SideNavSection title="販売管理">
          {(Object.keys(sections) as View[])
            .filter((v) => v !== "history" || project.role === "EDITOR")
            .map((v) => {
              const Icon = icons[v];
              return (
                <SideNavItem
                  key={v}
                  label={sections[v]}
                  icon={<Icon size={16} />}
                  isSelected={search.view === v}
                  onClick={() => {
                    select(project.id, v);
                    setMenuOpen(false);
                  }}
                />
              );
            })}
        </SideNavSection>
      )}
      <SideNavSection
        title="プロジェクト"
        endContent={
          project?.role === "EDITOR" && (
            <Button
              label="プロジェクトを作成"
              tooltip="プロジェクトを作成"
              variant="ghost"
              isIconOnly
              size="sm"
              icon={<Plus size={16} />}
              onClick={() => {
                setMenuOpen(false);
                create.reset();
                setAdding(true);
              }}
            />
          )
        }
      >
        {list.data?.map((item) => (
          <SideNavItem
            key={item.id}
            label={item.name}
            icon={<Folder size={16} />}
            isSelected={item.id === project?.id}
            onClick={() => {
              select(item.id);
              setMenuOpen(false);
            }}
          />
        ))}
      </SideNavSection>
    </SideNav>
  );
  return (
    <div className="min-h-dvh bg-white text-primary lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      {desktop ? (
        <aside className="sticky top-0 h-dvh border-r border-border bg-neutral-50 p-2">
          {sidebar}
        </aside>
      ) : (
        <>
          <header className="flex items-center justify-between bg-neutral-950 px-4 text-white">
            <Wordmark />
            <button
              aria-label="プロジェクトメニューを開く"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
              className="rounded p-2 hover:bg-neutral-800"
            >
              <Menu size={21} />
            </button>
          </header>
          <Drawer
            isOpen={menuOpen}
            onOpenChange={setMenuOpen}
            side="start"
            width={280}
            label="プロジェクトメニュー"
            padding={0}
          >
            <div className="h-full bg-neutral-50 p-2">{sidebar}</div>
          </Drawer>
        </>
      )}
      <main className="mx-auto w-full min-w-0 max-w-[1600px] px-5 pt-8 pb-12 sm:px-8 sm:pt-12 xl:px-10">
        {authError && <p role="alert">{authError}</p>}
        {list.isPending ? (
          <p>読み込み中…</p>
        ) : list.error ? (
          <p role="alert">{list.error.message}</p>
        ) : project ? (
          <SalesWorkspace
            key={project.id + search.view}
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
