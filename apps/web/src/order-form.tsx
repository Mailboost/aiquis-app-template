import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Plus, X } from "lucide-react";
import { yen, type Order, type Sales } from "./client";

export type OrderDraft = {
  customerId: string;
  lines: { productId: string; quantity: number }[];
};
const field =
  "w-full min-w-0 rounded-md border border-border bg-white px-3 py-2 text-sm";
export function OrderForm({
  sales,
  order,
  pending,
  onSave,
}: {
  sales: Sales;
  order?: Order;
  pending: boolean;
  onSave: (draft: OrderDraft) => void;
}) {
  const [customerId, setCustomer] = useState(order?.customerId ?? "");
  const [lines, setLines] = useState(
    () =>
      order?.lines.map((l) => ({
        key: l.id,
        productId: l.productId,
        quantity: String(l.quantity),
      })) ?? [{ key: crypto.randomUUID(), productId: "", quantity: "1" }],
  );
  const products = new Map(sales.products.map((p) => [p.id, p]));
  const selectedIds = lines.map((line) => line.productId).filter(Boolean);
  const duplicate = new Set(selectedIds).size !== selectedIds.length;
  const total = lines.reduce(
    (sum, l) =>
      sum + (products.get(l.productId)?.unitPrice ?? 0) * Number(l.quantity),
    0,
  );
  function change(
    key: string,
    patch: { productId?: string; quantity?: string },
  ) {
    setLines(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!duplicate)
          onSave({
            customerId,
            lines: lines.map((l) => ({
              productId: l.productId,
              quantity: Number(l.quantity),
            })),
          });
      }}
    >
      <label className="grid gap-1.5 text-sm font-semibold">
        取引先
        <select
          className={field}
          required
          value={customerId}
          onChange={(e) => setCustomer(e.target.value)}
        >
          <option value="">取引先を選択</option>
          {sales.customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code}　{c.name}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-3">
        {lines.map((line, i) => (
          <fieldset
            key={line.key}
            className="rounded-lg border border-border p-3"
          >
            <legend className="px-1 text-xs text-secondary">
              明細 {i + 1}
            </legend>
            <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_auto] items-end gap-2">
              <label className="grid gap-1 text-sm">
                商品
                <select
                  className={field}
                  required
                  value={line.productId}
                  onChange={(e) =>
                    change(line.key, { productId: e.target.value })
                  }
                >
                  <option value="">商品を選択</option>
                  {sales.products.map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.code}　{p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                数量
                <input
                  className={field}
                  type="number"
                  min="1"
                  max="10000"
                  step="1"
                  required
                  value={line.quantity}
                  onChange={(e) =>
                    change(line.key, { quantity: e.target.value })
                  }
                />
              </label>
              <Button
                type="button"
                label={"明細 " + (i + 1) + " を削除"}
                icon={<X size={15} />}
                variant="ghost"
                isIconOnly
                isDisabled={lines.length === 1}
                onClick={() =>
                  setLines(lines.filter((l) => l.key !== line.key))
                }
              />
            </div>
            {products.has(line.productId) && (
              <p className="mt-2 text-right text-xs text-secondary">
                単価 {yen(products.get(line.productId)!.unitPrice)}　小計{" "}
                {yen(
                  products.get(line.productId)!.unitPrice *
                    Number(line.quantity),
                )}
              </p>
            )}
          </fieldset>
        ))}
        {duplicate && (
          <p role="alert" className="text-red-700">
            同じ商品は1行にまとめてください。
          </p>
        )}
        <div>
          <Button
            type="button"
            label="明細を追加"
            variant="ghost"
            icon={<Plus size={15} />}
            isDisabled={lines.length >= 50}
            onClick={() =>
              setLines([
                ...lines,
                { key: crypto.randomUUID(), productId: "", quantity: "1" },
              ])
            }
          />
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
        <span className="text-sm">
          合計（税抜） <strong className="text-xl">{yen(total)}</strong>
        </span>
        <Button
          type="submit"
          label="下書きを保存"
          variant="primary"
          isDisabled={pending || duplicate}
        />
      </div>
    </form>
  );
}
