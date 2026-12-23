"use client";

import { buttonClassName } from "@/components/ui/button";
import { ChevronEnd } from "@/components/ui/icons";
import { LinkButton } from "@/components/ui/link-button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatePanel } from "@/components/ui/state-panel";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { formatDate, formatPrice } from "@/i18n/format";
import { LocaleLink } from "@/i18n/link";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";
import { isUnavailableError } from "@/lib/api-client";
import { interpolate } from "@/lib/utils";
import type { OrderSummary } from "@/types/orders";
import { useOrders } from "../hooks/use-orders";
import { OrderStatusBadge } from "./status-badge";

/** Historique des commandes du compte : statut de livraison et accès au détail. */
export function OrdersList() {
  const { dict, locale } = useI18n();
  const { status: authStatus } = useAuth();
  const resource = useOrders(authStatus === "authenticated");
  const orders = resource.data ?? [];

  return (
    <div>
      <h2 className="display display-md text-ink">{dict.orders.title}</h2>

      <div className="mt-6">
        {resource.status === "loading" || resource.status === "idle" ? (
          <div role="status" aria-label={dict.orders.loading} className="border-t border-line">
            {[0, 1, 2].map((key) => (
              <div key={key} className="flex items-center justify-between gap-4 border-b border-line py-6">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-40" />
                </div>
                <Skeleton className="h-5 w-20 rounded-xs" />
                <Skeleton className="h-4 w-24" />
              </div>
            ))}
          </div>
        ) : null}

        {resource.status === "error" ? (
          isUnavailableError(resource.error) ? (
            <StatePanel
              framed={false}
              eyebrow={dict.orders.eyebrow}
              title={dict.state.unavailable.title}
              body={dict.state.unavailable.body}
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
          )
        ) : null}

        {resource.status === "success" && orders.length === 0 ? (
          <StatePanel
            framed={false}
            eyebrow={dict.orders.eyebrow}
            title={dict.orders.empty.title}
            body={dict.orders.empty.body}
            action={<LinkButton href={localePath(locale, "/products")}>{dict.orders.empty.cta}</LinkButton>}
          />
        ) : null}

        {resource.status === "success" && orders.length > 0 ? (
          <>
            <div className="hidden grid-cols-12 gap-4 border-b border-line pb-3 sm:grid">
              <p className="eyebrow col-span-5 text-ink-muted">{dict.orders.eyebrow}</p>
              <p className="eyebrow col-span-3 text-ink-muted">{dict.orders.statusLabel}</p>
              <p className="eyebrow col-span-2 text-end text-ink-muted">{dict.orders.total}</p>
              <span className="col-span-2" aria-hidden="true" />
            </div>
            <ul className="border-t border-line sm:border-t-0">
              {orders.map((order) => (
                <OrderRow key={order.id} order={order} />
              ))}
            </ul>
          </>
        ) : null}
      </div>
    </div>
  );
}

function OrderRow({ order }: { order: OrderSummary }) {
  const { dict, locale } = useI18n();
  const placedOn = interpolate(dict.orders.placedOn, { date: formatDate(order.createdAt, locale) });

  return (
    <li className="border-b border-line">
      <LocaleLink
        href={`/account/orders/${order.id}`}
        className="group grid grid-cols-12 items-center gap-x-4 gap-y-2 py-5 transition-colors duration-300 hover:bg-paper/60 sm:py-6"
      >
        <div className="col-span-8 sm:col-span-5">
          <p className="text-sm font-semibold text-ink">
            {interpolate(dict.orders.number, { number: order.number })}
          </p>
          <p className="mt-1 text-xs text-ink-muted">{placedOn}</p>
        </div>
        <div className="col-span-4 justify-self-end sm:col-span-3 sm:justify-self-start">
          <OrderStatusBadge status={order.status} labels={dict.orders.status} />
        </div>
        <p className="col-span-8 text-sm tabular-nums text-ink-soft sm:col-span-2 sm:text-end sm:text-ink">
          {formatPrice(order.total, locale)}
        </p>
        <span className="col-span-4 flex justify-end sm:col-span-2">
          <span className="grid size-9 place-items-center rounded-full border border-line-strong text-ink transition-colors duration-300 group-hover:border-ink group-hover:bg-ink group-hover:text-canvas">
            <ChevronEnd className="size-4" />
          </span>
        </span>
      </LocaleLink>
    </li>
  );
}
