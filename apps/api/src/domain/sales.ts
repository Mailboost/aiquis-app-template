import { z } from "zod";

export const customerInput = z
  .object({
    code: z
      .string()
      .trim()
      .min(1)
      .max(32)
      .regex(/^[A-Za-z0-9_-]+$/)
      .transform((v) => v.toUpperCase()),
    name: z.string().trim().min(1).max(120),
  })
  .strict();
export const productInput = customerInput.extend({
  unitPrice: z.number().int().min(0).max(10_000_000),
});
const orderLine = z
  .object({
    productId: z.string().min(1),
    quantity: z.number().int().min(1).max(10_000),
  })
  .strict();
export const orderInput = z
  .object({
    customerId: z.string().min(1),
    lines: z
      .array(orderLine)
      .min(1)
      .max(50)
      .refine(
        (lines) => new Set(lines.map((l) => l.productId)).size === lines.length,
        "商品が重複しています",
      ),
  })
  .strict();
export const versionInput = z
  .object({ version: z.number().int().positive() })
  .strict();
export type OrderInput = z.infer<typeof orderInput>;
export type CustomerInput = z.infer<typeof customerInput>;
export type ProductInput = z.infer<typeof productInput>;
export const orderNumber = (number: number) =>
  "SO-" + String(number).padStart(5, "0");
export class AppError extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}
export function requireEditor(role: string) {
  if (role !== "EDITOR")
    throw new AppError(403, "このプロジェクトの編集権限が必要です");
}
