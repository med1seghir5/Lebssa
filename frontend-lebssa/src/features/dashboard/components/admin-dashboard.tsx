"use client";

import type { ReactNode } from "react";
import { AdminPageHeader } from "@/components/shared/admin-page-header";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ArrowUpRight,
  Bag,
  ChevronEnd,
  Package,
  Rotate,
  UserIcon,
  Wallet,
} from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { StatePanel } from "@/components/ui/state-panel";
import { formatDate, formatDateTime, formatPrice } from "@/i18n/format";
import { LocaleLink } from "@/i18n/link";
import { useI18n } from "@/i18n/provider";
import { cn, interpolate } from "@/lib/utils";
import type { DashboardMetrics } from "@/types/admin";
import type { OrderStatus } from "@/types/orders";
import { useDashboardMetrics } from "../hooks/use-dashboard-metrics";

const CARD = "rounded-xl border border-line bg-canvas p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-6";

const STATUS_ORDER: OrderStatus[] = ["CONFIRMED", "DISPATCHED", "DELIVERED", "CANCELLED"];

const STATUS_TONES: Record<OrderStatus, BadgeTone> = {
  CONFIRMED: "dark",
  DISPATCHED: "signal",
  DELIVERED: "success",
  CANCELLED: "danger",
};

/* Couleur de marque par statut — toujours accompagnée du libellé (jamais la couleur seule). */
const STATUS_DOTS: Record<OrderStatus, string> = {
  CONFIRMED: "bg-ink",
  DISPATCHED: "bg-signal",
  DELIVERED: "bg-success",
  CANCELLED: "bg-danger",
};

const STATUS_STROKES: Record<OrderStatus, string> = {
  CONFIRMED: "var(--color-ink)",
  DISPATCHED: "var(--color-signal)",
  DELIVERED: "var(--color-success)",
  CANCELLED: "var(--color-danger)",
};

/** Tableau de bord : indicateurs, revenus par jour, statuts, commandes récentes et alertes stock. */
export function AdminDashboard() {
  const { dict, locale } = useI18n();
  const copy = dict.admin.dashboard;
  const resource = useDashboardMetrics();
  const metrics = resource.data;

  return (
    <div>
      <AdminPageHeader
        eyebrow={dict.admin.eyebrow}
        title={dict.admin.modules.dashboard.title}
        description={dict.admin.modules.dashboard.description}
        actions={
          <Button variant="outline" size="sm" onClick={resource.reload}>
            <Rotate style={{ width: 14, height: 14 }} />
            {copy.refresh}
          </Button>
        }
      />

      <div className="mt-8">
        {resource.status === "loading" || resource.status === "idle" ? (
          <div role="status" aria-label={copy.loading}>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[0, 1, 2, 3].map((key) => (
                <Skeleton key={key} className="h-36 rounded-xl" />
              ))}
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-12">
              <Skeleton className="h-80 rounded-xl lg:col-span-8" />
              <Skeleton className="h-80 rounded-xl lg:col-span-4" />
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-12">
              <Skeleton className="h-80 rounded-xl lg:col-span-8" />
              <Skeleton className="h-80 rounded-xl lg:col-span-4" />
            </div>
          </div>
        ) : null}

        {resource.status === "error" ? (
          <StatePanel
            framed={false}
            role="alert"
            eyebrow={dict.admin.eyebrow}
            title={dict.admin.common.loadErrorTitle}
            body={dict.admin.common.loadErrorBody}
            action={
              <Button variant="outline" onClick={resource.reload}>
                {dict.admin.common.retry}
              </Button>
            }
          />
        ) : null}

        {resource.status === "success" && metrics ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard
                icon={<Wallet />}
                label={copy.revenue}
                value={formatPrice(metrics.revenue.total, locale)}
                note={copy.revenueNote}
                badge={
                  metrics.revenue.changePercent === null ? null : (
                    <Badge
                      tone={metrics.revenue.changePercent >= 0 ? "success" : "danger"}
                      className="gap-1"
                    >
                      <ArrowUpRight
                        style={{ width: 12, height: 12 }}
                        className={cn(metrics.revenue.changePercent < 0 && "rotate-90")}
                      />
                      {metrics.revenue.changePercent > 0 ? "+" : ""}
                      {metrics.revenue.changePercent}%
                    </Badge>
                  )
                }
              />
              <KpiCard
                icon={<Bag />}
                label={copy.ordersCount}
                value={String(metrics.orders.total)}
                note={interpolate(copy.ordersNote, { count: metrics.orders.total })}
                badge={
                  <Badge tone="signal" className="gap-1">
                    {interpolate(copy.inProgress, {
                      count:
                        (metrics.orders.byStatus.CONFIRMED ?? 0) +
                        (metrics.orders.byStatus.DISPATCHED ?? 0),
                    })}
                  </Badge>
                }
              />
              <KpiCard
                icon={<UserIcon />}
                label={copy.customers}
                value={String(metrics.customers.total)}
                note={copy.customersNote}
                badge={
                  metrics.customers.newLast30Days > 0 ? (
                    <Badge tone="success" className="gap-1">
                      {interpolate(copy.newCustomers, { count: metrics.customers.newLast30Days })}
                    </Badge>
                  ) : null
                }
              />
              <KpiCard
                icon={<Package />}
                label={copy.stockUnits}
                value={String(metrics.stock.units)}
                note={interpolate(copy.stockNote, { count: metrics.stock.variants })}
                badge={
                  metrics.stock.outOfStock > 0 ? (
                    <Badge tone="danger" className="gap-1">
                      {interpolate(copy.outOfStockBadge, { count: metrics.stock.outOfStock })}
                    </Badge>
                  ) : (
                    <Badge tone="success" className="gap-1">
                      {copy.stockOkBadge}
                    </Badge>
                  )
                }
              />
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-12">
              <RevenueChart metrics={metrics} className="lg:col-span-8" />
              <StatusCard metrics={metrics} className="lg:col-span-4" />
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-12">
              <RecentOrdersCard metrics={metrics} className="lg:col-span-8" />
              <StockAlertsCard metrics={metrics} className="lg:col-span-4" />
            </div>

            <p className="mt-6 text-xs text-ink-muted">
              {interpolate(copy.updatedAt, { date: formatDateTime(metrics.generatedAt, locale) })}
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  note,
  badge,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  note: string;
  badge: ReactNode;
}) {
  return (
    <div className={CARD}>
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-10 place-items-center rounded-lg border border-line bg-paper text-ink">
          {icon}
        </span>
        {badge}
      </div>
      <p className="mt-4 text-sm text-ink-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
        {value}
      </p>
      <p className="mt-1.5 text-xs text-ink-muted">{note}</p>
    </div>
  );
}

function RevenueChart({ metrics, className }: { metrics: DashboardMetrics; className?: string }) {
  const { dict, locale } = useI18n();
  const copy = dict.admin.dashboard;
  const series = metrics.revenueSeries;
  const max = series.reduce((highest, point) => Math.max(highest, Number(point.revenue)), 0);
  const total = series.reduce((sum, point) => sum + Number(point.revenue), 0);

  return (
    <section className={cn(CARD, className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-ink">{copy.revenueSeries}</h2>
          <p className="mt-0.5 text-xs text-ink-muted">{copy.revenueSeriesNote}</p>
        </div>
        <p className="font-mono text-lg font-medium tabular-nums text-ink">
          {formatPrice(total, locale)}
        </p>
      </div>

      {max > 0 ? (
        <div className="mt-6" role="group" aria-label={copy.revenueSeries}>
          <div className="flex h-44 items-end gap-1.5 border-b border-line sm:gap-2">
            {series.map((point) => {
              const value = Number(point.revenue);
              return (
                <div
                  key={point.date}
                  tabIndex={0}
                  aria-label={`${formatDate(point.date, locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} — ${formatPrice(point.revenue, locale)}`}
                  className="group relative flex h-full flex-1 flex-col justify-end rounded-t-xs outline-none"
                >
                  <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 rounded-md border border-line bg-canvas px-2.5 py-1.5 text-xs whitespace-nowrap text-ink shadow-md group-hover:block group-focus-visible:block">
                    <span className="block font-medium">
                      {formatDate(point.date, locale, { day: "numeric", month: "long", timeZone: "UTC" })}
                    </span>
                    <span className="mt-0.5 block font-mono tabular-nums text-ink-muted">
                      {formatPrice(point.revenue, locale)}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "mx-auto block w-full max-w-6 rounded-t-[4px] transition-colors duration-200",
                      value > 0
                        ? "bg-signal/75 group-hover:bg-signal group-focus-visible:bg-signal"
                        : "bg-transparent",
                    )}
                    style={{
                      height: `${max > 0 ? (value / max) * 100 : 0}%`,
                      minHeight: value > 0 ? "2px" : undefined,
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex gap-1.5 sm:gap-2" aria-hidden="true">
            {series.map((point, index) => (
              <span
                key={point.date}
                className="flex-1 truncate text-center text-[10px] text-ink-muted"
              >
                {index % 3 === 0 || index === series.length - 1
                  ? formatDate(point.date, locale, { day: "numeric", timeZone: "UTC" })
                  : ""}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-6 flex h-44 items-center justify-center rounded-lg border border-dashed border-line text-sm text-ink-muted">
          {copy.revenueSeriesEmpty}
        </div>
      )}
    </section>
  );
}

function StatusCard({ metrics, className }: { metrics: DashboardMetrics; className?: string }) {
  const { dict } = useI18n();
  const copy = dict.admin.dashboard;
  const total = metrics.orders.total;

  return (
    <section className={cn(CARD, className)}>
      <div>
        <h2 className="text-base font-semibold tracking-tight text-ink">{copy.byStatus}</h2>
        <p className="mt-0.5 text-xs text-ink-muted">
          {interpolate(copy.statusTotal, { count: total })}
        </p>
      </div>

      <div className="mt-6 flex flex-col items-center gap-6">
        <div className="relative">
          <StatusDonut byStatus={metrics.orders.byStatus} total={total} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-semibold tracking-tight text-ink">{total}</span>
            <span className="mt-0.5 text-[11px] text-ink-muted">{copy.ordersCount.toLowerCase()}</span>
          </div>
        </div>

        <ul className="w-full space-y-3">
          {STATUS_ORDER.map((status) => {
            const count = metrics.orders.byStatus[status] ?? 0;
            const share = total > 0 ? Math.round((count / total) * 100) : 0;
            return (
              <li key={status} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-sm text-ink-soft">
                  <span
                    aria-hidden="true"
                    className={cn("size-2.5 rounded-full", STATUS_DOTS[status])}
                  />
                  {dict.orders.status[status]}
                </span>
                <span className="font-mono text-sm tabular-nums text-ink">
                  {count}
                  <span className="ms-2 text-xs text-ink-muted">{share}%</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function StatusDonut({
  byStatus,
  total,
}: {
  byStatus: Record<OrderStatus, number>;
  total: number;
}) {
  const radius = 44;
  const stroke = 14;
  const circumference = 2 * Math.PI * radius;
  const gap = total > 1 ? 5 : 0;
  const segments: Array<{ status: OrderStatus; length: number; offset: number }> = [];
  for (const status of STATUS_ORDER) {
    const value = byStatus[status] ?? 0;
    if (value <= 0 || total <= 0) continue;
    const length = (value / total) * circumference;
    const previous = segments.reduce((sum, segment) => sum + segment.length, 0);
    segments.push({ status, length, offset: previous });
  }

  return (
    <svg viewBox="0 0 120 120" className="size-36 -rotate-90" aria-hidden="true" focusable="false">
      <circle
        cx="60"
        cy="60"
        r={radius}
        fill="none"
        stroke="var(--color-paper)"
        strokeWidth={stroke}
      />
      {segments.map((segment) => {
        const dash = Math.max(segment.length - gap, 0.5);
        return (
          <circle
            key={segment.status}
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke={STATUS_STROKES[segment.status]}
            strokeWidth={stroke}
            strokeDasharray={`${dash} ${circumference - dash}`}
            strokeDashoffset={-segment.offset}
          />
        );
      })}
    </svg>
  );
}

function RecentOrdersCard({ metrics, className }: { metrics: DashboardMetrics; className?: string }) {
  const { dict, locale } = useI18n();
  const copy = dict.admin.dashboard;
  const orders = metrics.recentOrders;

  return (
    <section className={cn(CARD, className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-ink">{copy.recentOrders}</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            {interpolate(copy.ordersNote, { count: metrics.orders.total })}
          </p>
        </div>
        <LocaleLink
          href="/admin/orders"
          className="inline-flex items-center gap-1 text-xs font-semibold text-signal transition-colors hover:text-signal-deep"
        >
          {copy.viewOrders}
          <ChevronEnd style={{ width: 14, height: 14 }} />
        </LocaleLink>
      </div>

      {orders.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-line py-10 text-center text-sm text-ink-muted">
          {copy.noOrders}
        </p>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-ink-muted">
                <th scope="col" className="pb-2.5 pe-4 text-start font-medium">
                  {copy.columns.number}
                </th>
                <th scope="col" className="pb-2.5 pe-4 text-start font-medium">
                  {copy.columns.customer}
                </th>
                <th scope="col" className="pb-2.5 pe-4 text-start font-medium">
                  {copy.columns.total}
                </th>
                <th scope="col" className="pb-2.5 pe-4 text-start font-medium">
                  {copy.columns.status}
                </th>
                <th scope="col" className="pb-2.5 text-end font-medium">
                  {copy.columns.date}
                </th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-line last:border-0">
                  <td className="py-3 pe-4 font-mono text-xs text-ink" dir="ltr">
                    {order.number}
                  </td>
                  <td className="py-3 pe-4 text-ink">{order.customerName || "—"}</td>
                  <td className="py-3 pe-4 font-mono text-xs tabular-nums text-ink">
                    {formatPrice(order.total, locale)}
                  </td>
                  <td className="py-3 pe-4">
                    <Badge tone={STATUS_TONES[order.status]}>{dict.orders.status[order.status]}</Badge>
                  </td>
                  <td className="py-3 text-end text-xs whitespace-nowrap text-ink-muted">
                    {formatDate(order.createdAt, locale, { day: "numeric", month: "short" })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function StockAlertsCard({ metrics, className }: { metrics: DashboardMetrics; className?: string }) {
  const { dict } = useI18n();
  const copy = dict.admin.dashboard;
  const variants = metrics.lowStockVariants;
  const alerts = metrics.stock.outOfStock + metrics.stock.lowStock;

  return (
    <section className={cn(CARD, className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-ink">{copy.stockAlerts}</h2>
          <p className="mt-0.5 text-xs text-ink-muted">{copy.stockAlertsNote}</p>
        </div>
        <Badge tone={alerts > 0 ? "warning" : "success"} className="gap-1">
          {interpolate(copy.alertsBadge, { count: alerts })}
        </Badge>
      </div>

      {variants.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-line py-10 text-center text-sm text-ink-muted">
          {copy.stockAllGood}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {variants.map((variant) => (
            <li key={variant.variantId} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{variant.productName}</p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {interpolate(copy.variantLabel, {
                    size: variant.size,
                    color: variant.color,
                  })}
                </p>
              </div>
              <Badge tone={variant.stock === 0 ? "danger" : "warning"} className="shrink-0 gap-1">
                {variant.stock === 0
                  ? copy.outOfStockLabel
                  : interpolate(copy.unitsLeft, { count: variant.stock })}
              </Badge>
            </li>
          ))}
        </ul>
      )}

      <LocaleLink
        href="/admin/stock"
        className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-signal transition-colors hover:text-signal-deep"
      >
        {copy.viewStock}
        <ChevronEnd style={{ width: 14, height: 14 }} />
      </LocaleLink>
    </section>
  );
}
