"use client";

import { buttonClassName } from "@/components/ui/button";
import { ArrowStart } from "@/components/ui/icons";
import { LinkButton } from "@/components/ui/link-button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatePanel } from "@/components/ui/state-panel";
import { formatDate, formatDateTime, formatPrice } from "@/i18n/format";
import { LocaleLink } from "@/i18n/link";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";
import { isNotFoundError, isUnavailableError } from "@/lib/api-client";
import { localizeColor } from "@/lib/color-label";
import { interpolate } from "@/lib/utils";
import type { OrderDetail } from "@/types/orders";
import { useOrder } from "../hooks/use-orders";
import { OrderStatusBadge } from "./status-badge";

/** Détail d'une commande du compte : pièces, total, adresse, contact, suivi. */
export function OrderDetailView({ id }: { id: string }) {
  const { dict, locale } = useI18n();
  const resource = useOrder(id);

  if (resource.status === "loading" || resource.status === "idle") {
    return <OrderDetailSkeleton label={dict.orders.detailLoading} />;
  }

  if (resource.status === "error" || !resource.data) {
    const missing = isNotFoundError(resource.error) || isUnavailableError(resource.error);
    return (
      <div>
        <BackToOrders />
        <div className="mt-6">
          {missing ? (
            <StatePanel
              framed={false}
              eyebrow={dict.orders.eyebrow}
              title={dict.orders.unavailable.title}
              body={dict.orders.unavailable.body}
              action={
                <LinkButton href={localePath(locale, "/account/orders")} variant="outline">
                  {dict.orders.backToOrders}
                </LinkButton>
              }
            />
          ) : (
            <StatePanel
              framed={false}
              role="alert"
              eyebrow={dict.orders.eyebrow}
              title={dict.orders.error.title}
              body={dict.orders.error.body}
              action={
                <button
                  type="button"
                  onClick={resource.reload}
                  className={buttonClassName({ variant: "outline" })}
                >
                  {dict.common.retry}
                </button>
              }
            />
          )}
        </div>
      </div>
    );
  }

  return <OrderDetailContent order={resource.data} />;
}

function BackToOrders() {
  const { dict } = useI18n();
  return (
    <LocaleLink
      href="/account/orders"
      className="link-line inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-ink"
    >
      <ArrowStart className="size-4" />
      {dict.orders.backToOrders}
    </LocaleLink>
  );
}

function OrderDetailContent({ order }: { order: OrderDetail }) {
  const { dict, locale } = useI18n();

  const addressLines = [
    order.shippingRecipientName,
    order.shippingLine1,
    order.shippingLine2,
    [order.shippingPostalCode, order.shippingCity].filter(Boolean).join(" "),
    order.shippingCountry,
  ].filter((line): line is string => Boolean(line && line.trim().length > 0));

  const contactLines = [
    `${order.contactFirstName} ${order.contactLastName}`.trim(),
    order.contactEmail,
    order.contactPhone,
    order.shippingPhone && order.shippingPhone !== order.contactPhone ? order.shippingPhone : null,
  ].filter((line): line is string => Boolean(line && line.length > 0));

  return (
    <div>
      <BackToOrders />

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <h2 className="display display-md text-ink">
            {interpolate(dict.orders.number, { number: order.number })}
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            {interpolate(dict.orders.placedOn, { date: formatDate(order.createdAt, locale) })}
          </p>
        </div>
        <OrderStatusBadge status={order.status} labels={dict.orders.status} />
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-8">
          {/* Pièces commandées */}
          <div className="hidden grid-cols-12 gap-3 border-b border-line pb-2 sm:grid">
            <p className="eyebrow col-span-6 text-ink-muted">{dict.orders.items}</p>
            <p className="eyebrow col-span-2 text-end text-ink-muted">{dict.orders.quantity}</p>
            <p className="eyebrow col-span-2 text-end text-ink-muted">{dict.orders.unitPrice}</p>
            <p className="eyebrow col-span-2 text-end text-ink-muted">{dict.orders.lineTotal}</p>
          </div>
          <ul className="divide-y divide-line border-b border-line sm:border-t-0">
            {order.items.map((item) => (
              <li key={item.id} className="grid grid-cols-12 items-baseline gap-x-3 gap-y-1 py-4">
                <div className="col-span-12 sm:col-span-6">
                  {item.productSlug ? (
                    <LocaleLink
                      href={`/products/${item.productSlug}`}
                      className="link-line text-sm font-semibold text-ink"
                    >
                      {item.productName}
                    </LocaleLink>
                  ) : (
                    <span className="text-sm font-semibold text-ink">{item.productName}</span>
                  )}
                  <p className="mt-1 text-xs text-ink-muted">
                    {localizeColor(item.variantColor, locale)} · {item.variantSize}
                  </p>
                </div>
                <p className="col-span-4 text-xs tabular-nums text-ink-soft sm:col-span-2 sm:text-end">
                  ×{item.quantity}
                </p>
                <p className="col-span-4 text-end text-xs tabular-nums text-ink-soft sm:col-span-2">
                  {formatPrice(item.unitPrice, locale)}
                </p>
                <p className="col-span-4 text-end text-sm tabular-nums text-ink sm:col-span-2">
                  {formatPrice(item.lineTotal, locale)}
                </p>
              </li>
            ))}
          </ul>

          <dl className="mt-4 flex items-baseline justify-between gap-4">
            <dt className="text-sm text-ink-soft">{dict.orders.total}</dt>
            <dd className="text-xl font-semibold tabular-nums text-ink">
              {formatPrice(order.total, locale)}
            </dd>
          </dl>

          <div className="mt-10 grid gap-8 border-t border-line pt-8 sm:grid-cols-2">
            <div>
              <p className="eyebrow text-ink-muted">{dict.orders.deliveryAddress}</p>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                {addressLines.length > 0
                  ? addressLines.map((line, index) => (
                      <span key={`${line}-${index}`} className="block">
                        {line}
                      </span>
                    ))
                  : "—"}
              </p>
            </div>
            <div>
              <p className="eyebrow text-ink-muted">{dict.orders.contact}</p>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                {contactLines.map((line, index) => (
                  <span key={`${line}-${index}`} className="block">
                    <bdi>{line}</bdi>
                  </span>
                ))}
              </p>
            </div>
          </div>
        </div>

        {/* Suivi de livraison */}
        <aside className="lg:col-span-4">
          <div className="border border-line bg-paper p-6 sm:p-7">
            <h3 className="eyebrow text-ink-muted">{dict.orders.tracking.title}</h3>
            <p className="mt-3 text-xs leading-relaxed text-ink-muted">{dict.orders.tracking.note}</p>

            {order.statusHistory.length > 0 ? (
              <ol className="mt-6 space-y-5 border-s border-line ps-5">
                {order.statusHistory.map((entry) => (
                  <li key={entry.id} className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute -start-[1.6rem] top-1 size-2 rounded-full bg-signal ring-4 ring-paper"
                    />
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink">
                      {dict.orders.status[entry.status] ?? entry.status}
                    </p>
                    <p className="mt-1 text-xs tabular-nums text-ink-muted">
                      {formatDateTime(entry.createdAt, locale)}
                    </p>
                    {entry.note ? (
                      <p className="mt-1 text-xs leading-relaxed text-ink-soft">{entry.note}</p>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-6 text-xs italic text-ink-muted">{dict.orders.tracking.empty}</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function OrderDetailSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label}>
      <Skeleton className="h-3 w-32" />
      <div className="mt-8 flex items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-3">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-3 w-36" />
        </div>
        <Skeleton className="h-5 w-20 rounded-xs" />
      </div>
      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-12 w-full" />
          ))}
        </div>
        <div className="lg:col-span-4">
          <Skeleton className="h-56 w-full" />
        </div>
      </div>
    </div>
  );
}
