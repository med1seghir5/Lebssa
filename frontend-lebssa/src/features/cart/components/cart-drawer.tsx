"use client";

import Link from "next/link";
import { LinkButton } from "@/components/ui/link-button";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { StatePanel } from "@/components/ui/state-panel";
import { Alert } from "@/components/ui/alert";
import { formatPrice } from "@/i18n/format";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";
import { CartLine } from "./cart-line";
import { useCart } from "./cart-provider";

/** Tiroir panier : s'ouvre à l'ajout d'une pièce ou depuis l'en-tête. */
export function CartDrawer() {
  const { dict, locale } = useI18n();
  const { cart, status, isOpen, closeCart, updateItem, removeItem, pendingItemId, mutationError, reload } =
    useCart();

  const items = cart?.items ?? [];
  const isEmpty = status === "ready" && items.length === 0;

  return (
    <Sheet
      open={isOpen}
      onClose={closeCart}
      title={dict.cart.drawerTitle}
      closeLabel={dict.cart.close}
      footer={
        status === "ready" && items.length > 0 ? (
          <div className="space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <span className="eyebrow text-ink-soft">{dict.cart.subtotal}</span>
              <span className="text-lg font-semibold tabular-nums text-ink">
                {formatPrice(cart?.subtotal ?? "0", locale)}
              </span>
            </div>
            <LinkButton href={localePath(locale, "/cart/checkout")} className="btn-shine w-full" onClick={closeCart}>
              {dict.cart.checkout}
            </LinkButton>
            <Link
              href={localePath(locale, "/cart")}
              onClick={closeCart}
              className="link-line mx-auto block w-fit text-center text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft hover:text-ink"
            >
              {dict.cart.viewCart}
            </Link>
          </div>
        ) : undefined
      }
    >
      <div className="flex min-h-full flex-col px-6">
        {status === "loading" ? (
          <div className="space-y-6 py-6" role="status" aria-label={dict.cart.loading}>
            {[0, 1].map((index) => (
              <div key={index} className="flex gap-4">
                <Skeleton className="size-24 shrink-0" />
                <div className="flex-1 space-y-2 py-1">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : isEmpty ? (
          <div className="flex flex-1 items-center py-8">
            <StatePanel
              framed={false}
              title={dict.cart.empty.title}
              body={dict.cart.empty.body}
              action={
                <LinkButton href={localePath(locale, "/products")} onClick={closeCart}>
                  {dict.cart.empty.cta}
                </LinkButton>
              }
            />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-1 items-center py-8">
            <StatePanel
              framed={false}
              title={dict.cart.error.load}
              body={dict.state.error.body}
              role="alert"
              action={
                <button
                  type="button"
                  onClick={reload}
                  className="inline-flex h-12 items-center rounded-xs border border-ink/40 px-6 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink transition-colors hover:border-ink hover:bg-ink hover:text-canvas"
                >
                  {dict.common.retry}
                </button>
              }
            />
          </div>
        ) : (
          <>
            {mutationError ? (
              <Alert tone="error" className="mt-4">
                {dict.cart.error.update}
              </Alert>
            ) : null}
            <div className="divide-y divide-line">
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
          </>
        )}
      </div>
    </Sheet>
  );
}
