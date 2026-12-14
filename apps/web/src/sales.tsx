import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Table } from "@astryxdesign/core/Table";
import { Plus, ReceiptText } from "lucide-react";
import { Dialog } from "./dialog";
import { OrderForm } from "./order-form";
import {
  request,
  sections,
  yen,
  orderNumber,
  orderTotal,
  type Customer,
  type Product,
  type Sales,
  type Order,
  type Project,
  type View,
} from "./client";

type Modal =
  | { kind: "customer" | "product" | "new" }
  | { kind: "edit" | "detail"; order: Order };
type Operation = { endpoint: string; method: "POST" | "PUT"; body: unknown };
type SalesEvent = {
  id: string;
  action: string;
  label: string;
  userId: string;
  at: string;
};
const actions: Record<string, string> = {
  "customer.created": "取引先登録",
  "product.created": "商品登録",
  "order.created": "受注作成",
  "order.updated": "下書き更新",
  "order.confirmed": "受注確定",
};
const date = (time: string) => new Date(time).toLocaleDateString("ja-JP");
function Status({ order }: { order: Order }) {
  const confirmed = order.status === "CONFIRMED";
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold " +
        (confirmed
          ? "bg-emerald-950 text-emerald-300"
          : "bg-amber-950 text-amber-300")
      }
    >
      <span className="size-1.5 rounded-full bg-current" />
      {confirmed ? "確定済み" : "下書き"}
    </span>
  );
}
function MasterForm({
  product,
  pending,
  save,
}: {
  product: boolean;
  pending: boolean;
  save: (body: unknown) => void;
}) {
  const [code, setCode] = useState(""),
    [name, setName] = useState(""),
    [price, setPrice] = useState("");
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save(
          product ? { code, name, unitPrice: Number(price) } : { code, name },
        );
      }}
    >
      <TextInput
        label="コード"
        description="半角英数字・ハイフン・アンダースコア（32文字まで）"
        value={code}
        onChange={setCode}
      />
      <TextInput
        label={product ? "商品名" : "取引先名"}
        value={name}
        onChange={setName}
      />
      {product && (
        <label className="grid gap-1 text-sm">
          販売単価（税抜・円）
          <input
            className="rounded-lg border border-border px-3 py-2"
            type="number"
            min="0"
            max="10000000"
            step="1"
            required
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </label>
      )}
      <Button
        type="submit"
        label="登録"
        variant="primary"
        isDisabled={
          pending ||
          !name.trim() ||
          name.trim().length > 120 ||
          !/^[-_a-zA-Z0-9]{1,32}$/.test(code.trim())
        }
      />
    </form>
  );
}

function EmailDraft({ path, order }: { path: string; order: Order }) {
  const draft = useMutation({
    mutationFn: () =>
      request<{ draft: string }>(
        path + "/orders/" + order.id + "/email-draft",
        "POST",
        { version: order.version },
      ),
    retry: false,
  });
  return (
    <section className="my-4 space-y-2 rounded-lg border border-border p-4 text-sm">
      <p className="text-secondary">
        商品名・数量・税抜単価をAIに送ります。メールは自動送信されません。
      </p>
      <Button
        label={draft.data ? "文案を再作成" : "AIで受注確認メールを下書き"}
        width="100%"
        isLoading={draft.isPending}
        isDisabled={draft.isPending}
        onClick={() => draft.mutate()}
      />
      {draft.error && (
        <p role="alert" className="text-red-300">
          {draft.error.message}
        </p>
      )}
      {draft.data && (
        <p
          role="status"
          className="whitespace-pre-wrap [overflow-wrap:anywhere]"
        >
          {draft.data.draft}
        </p>
      )}
    </section>
  );
}

export function SalesWorkspace({
  project,
  view,
  filter,
  changeView,
  userId,
}: {
  project: Project;
  view: View;
  filter: string;
  changeView: (v: View) => void;
  userId: string;
}) {
  const path = "/projects/" + project.id;
  const cache = useQueryClient();
  const editor = project.role === "EDITOR";
  const sales = useQuery({
    queryKey: ["sales", userId, project.id],
    queryFn: () => request<Sales>(path + "/sales"),
  });
  const history = useQuery({
    queryKey: ["sales-history", userId, project.id],
    queryFn: () => request<SalesEvent[]>(path + "/history"),
    enabled: view === "history" && editor,
  });
  const [modal, setModal] = useState<Modal | null>(null);
  const write = useMutation({
    mutationFn: ({ endpoint, method, body }: Operation) =>
      request(path + endpoint, method, body),
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["sales", userId] }),
        cache.invalidateQueries({
          queryKey: ["sales-history", userId, project.id],
        }),
      ]);
      setModal(null);
    },
    onError: () => {
      void sales.refetch();
    },
  });
  function open(value: Modal) {
    write.reset();
    setModal(value);
  }
  if (sales.isPending) return <p>読み込み中…</p>;
  if (sales.error) return <p role="alert">{sales.error.message}</p>;
  const data = sales.data;
  const confirmed = data.orders.filter((o) => o.status === "CONFIRMED");
  const match = (...text: string[]) =>
    text.join(" ").toLowerCase().includes(filter.trim().toLowerCase());
  const title = sections[view];
  const canOrder = data.customers.length > 0 && data.products.length > 0;
  const selected =
    modal && (modal.kind === "detail" || modal.kind === "edit")
      ? modal.order
      : null;
  const empty = (
    <p className="p-7 text-center text-sm text-secondary">
      {filter ? "検索に一致するデータがありません" : "まだ登録されていません"}
    </p>
  );
  return (
    <>
      <header className="mb-7 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {editor && view !== "history" && (
          <Button
            variant="primary"
            icon={<Plus size={15} />}
            label={view === "orders" ? "受注を作成" : title + "を登録"}
            isDisabled={view === "orders" && !canOrder}
            onClick={() =>
              open({
                kind:
                  view === "orders"
                    ? "new"
                    : view === "products"
                      ? "product"
                      : "customer",
              })
            }
          />
        )}
      </header>
      {view === "orders" && (
        <>
          <div className="mb-7 grid grid-cols-2 divide-x divide-zinc-800 rounded-xl border border-border bg-[#191a1c] py-4 sm:grid-cols-3">
            {[
              ["下書き", String(data.orders.length - confirmed.length) + " 件"],
              ["確定済み", String(confirmed.length) + " 件"],
              [
                "確定受注額（税抜）",
                yen(confirmed.reduce((n, o) => n + orderTotal(o.lines), 0)),
              ],
            ].map(([label, value], i) => (
              <div
                key={label}
                className={
                  "px-4 sm:px-6 " +
                  (i === 2 ? "col-span-2 mt-4 sm:col-span-1 sm:mt-0" : "")
                }
              >
                <p className="text-xs text-secondary">{label}</p>
                <strong className="mt-1 block text-xl tabular-nums sm:text-2xl">
                  {value}
                </strong>
              </div>
            ))}
          </div>
          {editor && !canOrder && (
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-border p-3 text-sm">
              受注を作成するには取引先と商品を登録してください。
              {!data.customers.length && (
                <Button
                  label="取引先へ"
                  onClick={() => changeView("customers")}
                />
              )}{" "}
              {!data.products.length && (
                <Button label="商品へ" onClick={() => changeView("products")} />
              )}
            </div>
          )}
        </>
      )}
      {view === "orders" && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <div className="min-w-[510px]">
            <Table<Order>
              data={data.orders.filter((o) =>
                match(orderNumber(o.number), o.customerName),
              )}
              emptyState={empty}
              hasHover
              columns={[
                {
                  key: "number",
                  header: "受注番号",
                  renderCell: (o) => (
                    <button
                      className="inline-flex items-center gap-2 font-semibold text-violet-300 hover:underline"
                      onClick={() => open({ kind: "detail", order: o })}
                    >
                      <ReceiptText size={14} />
                      {orderNumber(o.number)}
                    </button>
                  ),
                },
                { key: "customerName", header: "取引先" },
                {
                  key: "status",
                  header: "状態",
                  renderCell: (o) => <Status order={o} />,
                },
                {
                  key: "amount",
                  header: "金額（税抜）",
                  renderCell: (o) => yen(orderTotal(o.lines)),
                },
                {
                  key: "createdAt",
                  header: "登録日",
                  renderCell: (o) => date(o.createdAt),
                },
              ]}
            />
          </div>
        </div>
      )}
      {view === "customers" && (
        <Table<Customer>
          data={data.customers.filter((c) => match(c.code, c.name))}
          emptyState={empty}
          columns={[
            { key: "code", header: "取引先コード" },
            { key: "name", header: "取引先名" },
          ]}
        />
      )}
      {view === "products" && (
        <Table<Product>
          data={data.products.filter((p) => match(p.code, p.name))}
          emptyState={empty}
          columns={[
            { key: "code", header: "商品コード" },
            { key: "name", header: "商品名" },
            {
              key: "unitPrice",
              header: "単価（税抜）",
              renderCell: (p) => yen(p.unitPrice),
            },
          ]}
        />
      )}
      {view === "history" &&
        (!editor ? (
          <p>履歴の閲覧権限がありません。</p>
        ) : history.error ? (
          <p role="alert">{history.error.message}</p>
        ) : history.isPending ? (
          <p>読み込み中…</p>
        ) : (
          <Table<SalesEvent>
            data={history.data ?? []}
            emptyState={empty}
            columns={[
              {
                key: "action",
                header: "操作",
                renderCell: (e) => actions[e.action] ?? e.action,
              },
              { key: "label", header: "対象" },
              {
                key: "userId",
                header: "実行者",
                renderCell: (e) => (e.userId === userId ? "自分" : e.userId),
              },
              {
                key: "at",
                header: "日時",
                renderCell: (e) => new Date(e.at).toLocaleString("ja-JP"),
              },
            ]}
          />
        ))}
      {modal && (
        <Dialog
          title={
            modal.kind === "product"
              ? "商品を登録"
              : modal.kind === "customer"
                ? "取引先を登録"
                : modal.kind === "new"
                  ? "受注を作成"
                  : modal.kind === "edit"
                    ? "下書きを編集"
                    : orderNumber(selected!.number)
          }
          onClose={() => {
            if (!write.isPending) setModal(null);
          }}
        >
          {(modal.kind === "product" || modal.kind === "customer") && (
            <MasterForm
              product={modal.kind === "product"}
              pending={write.isPending}
              save={(body) =>
                write.mutate({
                  endpoint:
                    modal.kind === "product" ? "/products" : "/customers",
                  method: "POST",
                  body,
                })
              }
            />
          )}
          {(modal.kind === "new" || modal.kind === "edit") && (
            <OrderForm
              sales={data}
              order={selected ?? undefined}
              pending={write.isPending}
              onSave={(input) =>
                write.mutate(
                  selected
                    ? {
                        endpoint: "/orders/" + selected.id,
                        method: "PUT",
                        body: { ...input, version: selected.version },
                      }
                    : { endpoint: "/orders", method: "POST", body: input },
                )
              }
            />
          )}
          {modal.kind === "detail" && selected && (
            <>
              <div className="mb-5 flex items-center justify-between gap-3">
                <strong>{selected.customerName}</strong>
                <Status order={selected} />
              </div>
              <ul className="divide-y divide-zinc-800 border-y border-border">
                {selected.lines.map((l) => (
                  <li
                    key={l.id}
                    className="flex items-center justify-between gap-2 py-3 text-sm"
                  >
                    <span>
                      <span className="block text-xs text-secondary">
                        {l.productCode}
                      </span>
                      {l.productName}
                    </span>
                    <span className="text-right">
                      <strong>{yen(l.quantity * l.unitPrice)}</strong>
                      <span className="block text-xs text-secondary">
                        {l.quantity} × {yen(l.unitPrice)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              <div className="my-5 flex items-center justify-between">
                <span>合計（税抜）</span>
                <strong className="text-2xl">
                  {yen(orderTotal(selected.lines))}
                </strong>
              </div>
              {editor && data.gatewayEnabled && (
                <EmailDraft
                  key={selected.id + ":" + selected.version}
                  path={path}
                  order={selected}
                />
              )}
              {selected.confirmedAt && (
                <p className="text-sm text-secondary">
                  確定日時　
                  {new Date(selected.confirmedAt).toLocaleString("ja-JP")}
                </p>
              )}
              {editor && selected.status === "DRAFT" && (
                <>
                  <p className="mb-3 text-sm text-secondary">
                    確定すると取引先・明細・金額は固定されます。
                  </p>
                  <div className="flex justify-end gap-2">
                    <Button
                      label="下書きを編集"
                      isDisabled={write.isPending}
                      onClick={() => open({ kind: "edit", order: selected })}
                    />
                    <Button
                      label="受注を確定"
                      variant="primary"
                      isDisabled={write.isPending}
                      onClick={() =>
                        write.mutate({
                          endpoint: "/orders/" + selected.id + "/confirm",
                          method: "POST",
                          body: { version: selected.version },
                        })
                      }
                    />
                  </div>
                </>
              )}
            </>
          )}
          {write.error && (
            <p className="mt-4 text-sm text-red-300" role="alert">
              {write.error.message}
            </p>
          )}
        </Dialog>
      )}
    </>
  );
}
