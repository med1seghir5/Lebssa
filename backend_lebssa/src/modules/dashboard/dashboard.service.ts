// Dashboard & Analytics — statistiques de revenus & de stock (agrégations Prisma, lecture seule).
import { env } from "../../config/env";
import { prisma } from "../../config/database";
import { Prisma } from "../../generated/prisma/client";
import { formatMoney } from "../../utils/money";
import type { OrderStatusValue } from "../orders/orders.types";
import type {
  DashboardLowStockVariantDto,
  DashboardMetricsDto,
  DashboardRecentOrderDto,
  DashboardRevenuePointDto,
} from "./dashboard.types";

const CURRENCY = "DZD";
const SERIES_DAYS = 14;
const PERIOD_DAYS = 30;
const RECENT_ORDERS_LIMIT = 5;
const LOW_STOCK_LIMIT = 5;
const DAY_MS = 86_400_000;

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function shiftDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

const variantInclude = {
  product: { select: { name: true, slug: true } },
} as const;

/** Revenus (commandes non annulées), commandes par statut, état du stock, clients et activité récente. */
export async function getMetrics(): Promise<DashboardMetricsDto> {
  const now = new Date();
  const today = startOfUtcDay(now);
  const seriesStart = shiftDays(today, -(SERIES_DAYS - 1));
  const currentPeriodStart = shiftDays(today, -(PERIOD_DAYS - 1));
  const previousPeriodStart = shiftDays(currentPeriodStart, -PERIOD_DAYS);

  const [
    revenueAggregate,
    statusGroups,
    activeVariants,
    stockAggregate,
    outOfStock,
    lowStock,
    recentOrders,
    lowStockVariants,
    customers,
    newCustomers,
    seriesOrders,
    currentPeriodRevenue,
    previousPeriodRevenue,
  ] = await Promise.all([
    prisma.order.aggregate({
      where: { status: { not: "CANCELLED" } },
      _sum: { total: true },
      _count: { _all: true },
    }),
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.productVariant.count({ where: { isActive: true } }),
    prisma.productVariant.aggregate({
      where: { isActive: true },
      _sum: { stock: true },
    }),
    prisma.productVariant.count({ where: { isActive: true, stock: 0 } }),
    prisma.productVariant.count({
      where: { isActive: true, stock: { gt: 0, lte: env.LOW_STOCK_THRESHOLD } },
    }),
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: RECENT_ORDERS_LIMIT,
      select: {
        id: true,
        number: true,
        total: true,
        status: true,
        createdAt: true,
        contactFirstName: true,
        contactLastName: true,
      },
    }),
    prisma.productVariant.findMany({
      where: { isActive: true, stock: { lte: env.LOW_STOCK_THRESHOLD } },
      orderBy: [{ stock: "asc" }, { product: { name: "asc" } }],
      take: LOW_STOCK_LIMIT,
      include: variantInclude,
    }),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.user.count({ where: { role: "CUSTOMER", createdAt: { gte: currentPeriodStart } } }),
    prisma.order.findMany({
      where: { createdAt: { gte: seriesStart } },
      select: { status: true, total: true, createdAt: true },
    }),
    prisma.order.aggregate({
      where: { status: { not: "CANCELLED" }, createdAt: { gte: currentPeriodStart } },
      _sum: { total: true },
    }),
    prisma.order.aggregate({
      where: {
        status: { not: "CANCELLED" },
        createdAt: { gte: previousPeriodStart, lt: currentPeriodStart },
      },
      _sum: { total: true },
    }),
  ]);

  const byStatus: Record<OrderStatusValue, number> = {
    CONFIRMED: 0,
    DISPATCHED: 0,
    DELIVERED: 0,
    CANCELLED: 0,
  };
  for (const group of statusGroups) {
    byStatus[group.status] = group._count._all;
  }

  const dayTotals = new Map<string, { revenue: Prisma.Decimal; orders: number }>();
  for (let index = 0; index < SERIES_DAYS; index += 1) {
    dayTotals.set(dayKey(shiftDays(seriesStart, index)), {
      revenue: new Prisma.Decimal(0),
      orders: 0,
    });
  }
  for (const order of seriesOrders) {
    if (order.status === "CANCELLED") continue;
    const entry = dayTotals.get(dayKey(order.createdAt));
    if (!entry) continue;
    entry.revenue = entry.revenue.plus(order.total);
    entry.orders += 1;
  }
  const revenueSeries: DashboardRevenuePointDto[] = Array.from(
    dayTotals,
    ([date, value]) => ({ date, revenue: formatMoney(value.revenue), orders: value.orders }),
  );

  const currentTotal = currentPeriodRevenue._sum.total ?? new Prisma.Decimal(0);
  const previousTotal = previousPeriodRevenue._sum.total ?? new Prisma.Decimal(0);
  const changePercent = previousTotal.gt(0)
    ? currentTotal.minus(previousTotal).div(previousTotal).mul(100).toDecimalPlaces(1).toNumber()
    : null;

  const recentOrderDtos: DashboardRecentOrderDto[] = recentOrders.map((order) => ({
    id: order.id,
    number: order.number,
    customerName: `${order.contactFirstName} ${order.contactLastName}`.trim(),
    total: formatMoney(order.total),
    status: order.status,
    createdAt: order.createdAt.toISOString(),
  }));

  const lowStockDtos: DashboardLowStockVariantDto[] = lowStockVariants.map((variant) => ({
    variantId: variant.id,
    productName: variant.product.name,
    productSlug: variant.product.slug,
    size: variant.size,
    color: variant.color,
    stock: variant.stock,
  }));

  return {
    revenue: {
      total: formatMoney(revenueAggregate._sum.total ?? new Prisma.Decimal(0)),
      currency: CURRENCY,
      orders: revenueAggregate._count._all,
      changePercent,
    },
    orders: {
      total: Object.values(byStatus).reduce((sum, count) => sum + count, 0),
      byStatus,
    },
    stock: {
      variants: activeVariants,
      units: stockAggregate._sum.stock ?? 0,
      outOfStock,
      lowStock,
      lowStockThreshold: env.LOW_STOCK_THRESHOLD,
    },
    customers: {
      total: customers,
      newLast30Days: newCustomers,
    },
    revenueSeries,
    recentOrders: recentOrderDtos,
    lowStockVariants: lowStockDtos,
    generatedAt: now.toISOString(),
  };
}
