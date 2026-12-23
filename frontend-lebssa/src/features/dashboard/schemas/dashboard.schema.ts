import { z } from "zod";
import type { DashboardMetrics } from "@/types/admin";

const money = z
  .union([z.string(), z.number()])
  .transform((value) => (typeof value === "number" ? value.toFixed(2) : value));

const count = z.number().default(0).catch(0);

const orderStatusSchema = z
  .enum(["CONFIRMED", "DISPATCHED", "DELIVERED", "CANCELLED"])
  .catch("CONFIRMED");

const revenuePointSchema = z.object({
  date: z.string().catch(""),
  revenue: money,
  orders: count,
});

const recentOrderSchema = z.object({
  id: z.string(),
  number: z.string(),
  customerName: z.string().catch(""),
  total: money,
  status: orderStatusSchema,
  createdAt: z.string().catch(""),
});

const lowStockVariantSchema = z.object({
  variantId: z.string(),
  productName: z.string(),
  productSlug: z.string().catch(""),
  size: z.string().catch(""),
  color: z.string().catch(""),
  stock: count,
});

const metricsSchema = z.object({
  revenue: z.object({
    total: money,
    currency: z.string().catch("DZD"),
    orders: count,
    changePercent: z.number().nullable().catch(null),
  }),
  orders: z.object({
    total: count,
    byStatus: z.object({
      CONFIRMED: count,
      DISPATCHED: count,
      DELIVERED: count,
      CANCELLED: count,
    }),
  }),
  stock: z.object({
    variants: count,
    units: count,
    outOfStock: count,
    lowStock: count,
    lowStockThreshold: z.number().default(5).catch(5),
  }),
  customers: z.object({ total: count, newLast30Days: count }).catch({ total: 0, newLast30Days: 0 }),
  revenueSeries: z.array(revenuePointSchema).catch([]),
  recentOrders: z.array(recentOrderSchema).catch([]),
  lowStockVariants: z.array(lowStockVariantSchema).catch([]),
  generatedAt: z.string().catch(""),
});

/** Normalise `GET /api/dashboard/metrics`. */
export function parseDashboardMetrics(payload: unknown): DashboardMetrics {
  return metricsSchema.parse(payload);
}
