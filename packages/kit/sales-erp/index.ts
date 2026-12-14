import {
  requireEditor,
  orderNumber,
  type OrderInput,
  type CustomerInput,
  type ProductInput,
} from "./domain.ts";
import { withSalesStore } from "./store.ts";

export * from "./domain.ts";

export function sales(userId: string, projectId: string) {
  return withSalesStore(userId, projectId, async (store) => ({
    ...(await store.catalog()),
    orders: await store.orders(),
  }));
}
export function history(userId: string, projectId: string) {
  return withSalesStore(userId, projectId, async (store, role) => {
    requireEditor(role);
    return store.events();
  });
}
export function registerMaster(
  userId: string,
  projectId: string,
  input: CustomerInput | ProductInput,
) {
  return withSalesStore(userId, projectId, async (store, role) => {
    requireEditor(role);
    const product = "unitPrice" in input;
    const row = product
      ? await store.product(input)
      : await store.customer(input);
    await store.log(
      product ? "product.created" : "customer.created",
      row.id,
      row.code + " · " + row.name,
    );
    return row;
  });
}
export function saveOrder(
  userId: string,
  projectId: string,
  input: OrderInput,
  draft?: { id: string; version: number },
) {
  return withSalesStore(userId, projectId, async (store, role) => {
    requireEditor(role);
    const { customerId, customerName, lines } = await store.snapshot(input);
    const order = draft
      ? await store.changeDraft(draft.id, draft.version, {
          customerId,
          customerName,
        })
      : await store.saveNew(await store.nextNumber(), customerId, customerName);
    await store.replaceLines(order.id, lines);
    await store.log(
      draft ? "order.updated" : "order.created",
      order.id,
      orderNumber(order.number),
    );
    return { id: order.id };
  });
}
export function confirmOrder(
  userId: string,
  projectId: string,
  id: string,
  version: number,
) {
  return withSalesStore(userId, projectId, async (store, role) => {
    requireEditor(role);
    const order = await store.changeDraft(id, version, {
      status: "CONFIRMED",
      confirmedAt: new Date(),
    });
    await store.log("order.confirmed", id, orderNumber(order.number));
    return { id };
  });
}
