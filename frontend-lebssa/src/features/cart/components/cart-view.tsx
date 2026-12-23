"use client";

import { Alert } from "@/components/ui/alert";
import { buttonClassName } from "@/components/ui/button";
import { ArrowEnd, ArrowStart } from "@/components/ui/icons";
import { LinkButton } from "@/components/ui/link-button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatePanel } from "@/components/ui/state-panel";
import { formatPrice } from "@/i18n/format";
import { LocaleLink } from "@/i18n/link";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";
import { CartLine } from "./cart-line";
import { useCart } from "./cart-provider";

/** Page panier : lignes éditables, sous-total et accès au checkout. */
export function CartView() {
  const { dict, locale } = useI18n();
  const { cart, status, updateItem, removeItem, pendingItemId, mutationError, reload } = useCart();
  const items = cart?.items ?? [];

  return (
    <section aria-labelledby="cart-title" className="bg-canvas">
      <div className="shell pt-10 pb-24 lg:pt-14 lg:pb-32">
        <p className="eyebrow text-ink-muted">{dict.cart.eyebrow}</p>
        <h1 id="cart-title" className="display display-xl mt-5 text-ink">
          {dict.cart.title}
        </h1>

        <div className="mt-12">
          {status === "loading" ? (
            <div role="status" aria-label={dict.cart.loading} className="grid gap-12 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-8">
                {[0, 1].map((key) => (
                  <div key={key} className="flex gap-4">
                    <Skeleton className="size-24 shrink-0 sm:size-28" />
                    <div className="flex-1 space-y-2.5 py-1">
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="h-3 w-1/3" />
                      <Skeleton className="h-10 w-32 rounded-xs" />
                    </div>
                  </div>
                ))}
              </div>
              <div className="lg:col-span-4">
                <div className="skeleton h-56 w-full" />
              </div>
            </div>
          ) : status === "ready" && items.length === 0 ? (
            <StatePanel
              framed={false}
              eyebrow={dict.cart.eyebrow}
              title={dict.cart.empty.title}
              body={dict.cart.empty.body}
              action={<LinkButton href={localePath(locale, "/products")}>{dict.cart.empty.cta}</LinkButton>}
            />
          ) : items.length === 0 ? (
            <StatePanel
              framed={false}
              role="alert"
              eyebrow={dict.cart.eyebrow}
              title={dict.cart.error.load}
              body={dict.state.error.body}
              action={
                <button type="button" onClick={reload} className={buttonClassName({ variant: "outline" })}>
                  {dict.common.retry}
                </button>
              }
            />
          ) : (
            <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
              <div className="lg:col-span-8">
                {mutationError ? (
                  <Alert tone="error" className="mb-4">
                    {dict.cart.error.update}
                  </Alert>
                ) : null}
                <div className="divide-y divide-line border-t border-line">
                  {items.map((item) => (
                    <CartLine
                      key={item.id}
                      item={item}
                      pending={pendingItemId === item.id}
                      onUpdateQuantity={(quantity) => void updateItem(item.id, quantity)}
                      onRemove={() => void removeItem(item.id)}
                    />
                  ))}
                </div>
                <LocaleLink
                  href="/products"
                  className="link-line mt-8 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-ink"
                >
                  <ArrowStart className="size-4" />
                  {dict.cart.continue}
                </LocaleLink>
              </div>

              <aside className="lg:col-span-4" aria-label={dict.cart.subtotal}>
                <div className="border border-line bg-paper p-6 sm:p-8 lg:sticky lg:top-[calc(var(--header-h,76px)+2rem)]">
                  <h2 className="eyebrow text-ink-muted">{dict.cart.subtotal}</h2>
                  <p className="mt-4 flex items-baseline justify-between gap-4">
                    <span className="text-sm text-ink-soft">{dict.cart.total}</span>
                    <span className="text-2xl font-semibold tabular-nums text-ink">
                      {formatPrice(cart?.subtotal ?? "0", locale)}
                    </span>
                  </p>
                  <p className="mt-4 text-xs leading-relaxed text-ink-muted">{dict.cart.totalNote}</p>
                  <LinkButton
                    href={localePath(locale, "/cart/checkout")}
                    size="lg"
                    className="btn-shine mt-7 w-full"
                  >
                    {dict.cart.checkout}
                    <ArrowEnd className="size-4 transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover/btn:translate-x-[3px] rtl:group-hover/btn:-translate-x-[3px]" />
                  </LinkButton>
                </div>
              </aside>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
