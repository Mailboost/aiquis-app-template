export type Role = "EDITOR" | "VIEWER";
export type Project = {
  id: string;
  name: string;
  org: { id: string; name: string };
  role: Role;
};
export type Customer = { id: string; code: string; name: string };
export type Product = Customer & { unitPrice: number };
export type OrderLine = {
  id: string;
  productId: string;
  productCode: string;
  productName: string;
  unitPrice: number;
  quantity: number;
};
export type Order = {
  id: string;
  number: number;
  customerId: string;
  customerName: string;
  status: "DRAFT" | "CONFIRMED";
  version: number;
  createdAt: string;
  confirmedAt: string | null;
  lines: OrderLine[];
};
export type Sales = {
  gatewayEnabled?: boolean;
  customers: Customer[];
  products: Product[];
  orders: Order[];
};
export const sections = {
  orders: "受注一覧",
  customers: "取引先",
  products: "商品",
  history: "操作履歴",
};
export type View = keyof typeof sections;
export const yen = (amount: number) =>
  new Intl.NumberFormat("ja-JP", { style: "currency", currency: "JPY" }).format(
    amount,
  );
export const orderNumber = (n: number) => "SO-" + String(n).padStart(5, "0");
export const orderTotal = (lines: { unitPrice: number; quantity: number }[]) =>
  lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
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
