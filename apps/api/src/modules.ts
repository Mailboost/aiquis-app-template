import { Hono } from "hono";

export * from "@aiquis/kit/user-management";
export * from "@aiquis/kit/sales-erp";

export const extensions = new Hono<{ Variables: { userId: string } }>();
