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
import {
  DropdownMenu,
  type DropdownMenuOption,
} from "@astryxdesign/core/DropdownMenu";
import { Drawer } from "@astryxdesign/core/Drawer";
import {
  SideNav,
  SideNavItem,
  SideNavSection,
} from "@astryxdesign/core/SideNav";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import {
  ArrowRight,
  Box,
  Building2,
  Check,
  ChevronsUpDown,
  PanelLeft,
  Search,
  UserRound,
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
  return <span className="text-xl font-bold tracking-tight">AIQUIS</span>;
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
          <div className="w-fit">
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
    <Theme theme={neutralTheme} mode="dark">
      <Workspace
        key={session.data.userId}
        userId={session.data.userId}
        logout={() => auth.mutate("logout")}
        authError={auth.error?.message}
      />
    </Theme>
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
  const search: { project?: string; view: View } = route.useSearch(),
    navigate = route.useNavigate();
  const [adding, setAdding] = useState(false),
    [name, setName] = useState("");
  const desktop = useMediaQuery("(min-width: 64rem)");
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [filter, setFilter] = useState("");
  function closeSearch() {
    setSearchOpen(false);
    setFilter("");
  }
  useEffect(closeSearch, [search.view, search.project]);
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
  const groups: { title: string; views: View[] }[] = [
    { title: "販売管理", views: ["orders"] },
    { title: "マスター", views: ["customers", "products"] },
    ...(project?.role === "EDITOR"
      ? [{ title: "管理", views: ["history" as const] }]
      : []),
  ];
  const projectItems: DropdownMenuOption[] = (list.data ?? []).map((item) => ({
    id: item.id,
    label: item.name,
    description: item.org.name,
    endContent: item.id === project?.id ? <Check size={15} /> : undefined,
    onClick: () => select(item.id),
  }));
  if (project?.role === "EDITOR")
    projectItems.push(
      { type: "divider" },
      {
        label: "プロジェクトを作成",
        icon: <Plus size={16} />,
        onClick: () => {
          create.reset();
          setAdding(true);
        },
      },
    );
  const sidebar = (
    <SideNav
      aria-label="プロジェクトナビゲーション"
      className="w-full"
      footer={
        project && (
          <div className="flex min-w-0 items-center gap-2.5 border-t border-zinc-700/60 px-2 pt-3 pb-2 text-sm font-semibold">
            <Building2 size={17} className="shrink-0 text-zinc-400" />
            <span className="truncate">{project.org.name}</span>
          </div>
        )
      }
    >
      {project &&
        groups.map((group) => (
          <SideNavSection key={group.title} title={group.title}>
            {group.views.map((v) => {
              const Icon = icons[v];
              return (
                <SideNavItem
                  key={v}
                  label={sections[v]}
                  icon={<Icon size={17} strokeWidth={1.6} />}
                  isSelected={search.view === v}
                  onClick={() => {
                    select(project.id, v);
                    setMenuOpen(false);
                  }}
                />
              );
            })}
          </SideNavSection>
        ))}
    </SideNav>
  );
  const toggleLabel = desktop
    ? collapsed
      ? "サイドバーを表示"
      : "サイドバーを隠す"
    : "業務メニューを開く";
  return (
    <div className="min-h-dvh bg-[#111214] text-zinc-100">
      <header className="sticky top-0 z-20 flex h-14 items-stretch border-b border-zinc-800 bg-[#111214]">
        <div className="flex shrink-0 items-center justify-between gap-1 px-2 sm:gap-4 sm:px-4 lg:w-[216px] lg:border-r lg:border-zinc-800 lg:bg-[#191a1c]">
          <Wordmark />
          <Button
            label={toggleLabel}
            tooltip={toggleLabel}
            variant="ghost"
            size="sm"
            isIconOnly
            aria-expanded={desktop ? !collapsed : menuOpen}
            icon={desktop ? <PanelLeft size={17} /> : <Menu size={17} />}
            onClick={() =>
              desktop ? setCollapsed(!collapsed) : setMenuOpen(true)
            }
          />
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-2 px-2 sm:gap-4 sm:px-5">
          {project && (
            <DropdownMenu
              items={projectItems}
              presentation="popover"
              renderTrigger={(props) => (
                <button
                  {...props}
                  aria-label={"プロジェクトを切り替え：" + project.name}
                  className="flex min-w-0 items-center gap-1.5 rounded px-1 py-1.5 text-sm font-semibold hover:bg-zinc-800"
                >
                  <span className="truncate">{project.name}</span>
                  <ChevronsUpDown
                    size={14}
                    className="shrink-0 text-zinc-400"
                  />
                </button>
              )}
            />
          )}
          <span className="hidden items-center gap-3 text-sm text-zinc-300 md:flex">
            <span className="text-lg text-zinc-600">/</span>
            <Box size={16} className="text-emerald-400" />
            販売管理
          </span>
          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-4">
            {project && search.view !== "history" && (
              <button
                aria-label={sections[search.view] + "を検索"}
                aria-expanded={searchOpen}
                onClick={() =>
                  searchOpen ? closeSearch() : setSearchOpen(true)
                }
                className="flex items-center gap-2 rounded px-2 py-1.5 text-sm text-zinc-300 hover:bg-zinc-800"
              >
                <Search size={16} />
                <span className="hidden sm:inline">検索</span>
              </button>
            )}
            <DropdownMenu
              alignment="end"
              items={[
                {
                  label: "ログアウト",
                  icon: <LogOut size={15} />,
                  onClick: logout,
                },
              ]}
              renderTrigger={(props) => (
                <button
                  {...props}
                  aria-label="アカウントメニュー"
                  className="grid size-8 place-items-center rounded-full bg-violet-800 text-violet-100 hover:bg-violet-700"
                >
                  <UserRound size={16} />
                </button>
              )}
            />
          </div>
        </div>
      </header>
      <div
        className={
          desktop && !collapsed ? "grid grid-cols-[216px_minmax(0,1fr)]" : ""
        }
      >
        {desktop && !collapsed && (
          <aside className="sticky top-14 h-[calc(100dvh-3.5rem)] border-r border-zinc-800 bg-[#191a1c] px-1.5 pt-3">
            {sidebar}
          </aside>
        )}
        {!desktop && (
          <Drawer
            isOpen={menuOpen}
            onOpenChange={setMenuOpen}
            side="start"
            width={252}
            label="業務メニュー"
            padding={0}
          >
            <div className="flex h-full flex-col bg-[#191a1c]">
              <div className="flex h-14 shrink-0 items-center justify-between border-b border-zinc-800 px-4">
                <Wordmark />
                <Button
                  label="メニューを閉じる"
                  icon={<X size={17} />}
                  isIconOnly
                  variant="ghost"
                  onClick={() => setMenuOpen(false)}
                />
              </div>
              <div className="min-h-0 flex-1 px-1.5 pt-3">{sidebar}</div>
            </div>
          </Drawer>
        )}
        <main className="mx-auto w-full min-w-0 max-w-[1440px] px-4 pt-7 pb-12 sm:px-8 lg:px-12 xl:px-16">
          {project && searchOpen && search.view !== "history" && (
            <div className="mb-5 flex max-w-md items-center gap-2">
              <TextInput
                type="search"
                label={sections[search.view] + "を検索"}
                isLabelHidden
                hasAutoFocus
                hasClear
                width="100%"
                placeholder={sections[search.view] + "を検索"}
                value={filter}
                onChange={setFilter}
                onKeyDown={(e) => {
                  if (e.key === "Escape") closeSearch();
                }}
              />
              <Button
                label="検索を閉じる"
                variant="ghost"
                icon={<X size={15} />}
                isIconOnly
                onClick={closeSearch}
              />
            </div>
          )}
          {authError && <p role="alert">{authError}</p>}
          {list.isPending ? (
            <p>読み込み中…</p>
          ) : list.error ? (
            <p role="alert">{list.error.message}</p>
          ) : project ? (
            <SalesWorkspace
              key={project.id + search.view}
              project={project}
              filter={filter}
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
  <Theme theme={neutralTheme} mode="light">
    <QueryClientProvider client={cache}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </Theme>,
);
