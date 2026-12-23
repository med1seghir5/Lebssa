"use client";

import { MediaImage } from "@/components/shared/media";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { Trash } from "@/components/ui/icons";
import { formatPrice } from "@/i18n/format";
import { LocaleLink } from "@/i18n/link";
import { useI18n } from "@/i18n/provider";
import { localizeColor } from "@/lib/color-label";
import type { CartItem } from "@/types/cart";

export interface CartLineProps {
  item: CartItem;
  pending: boolean;
  onUpdateQuantity: (quantity: number) => void;
  onRemove: () => void;
}

/** Ligne de panier partagée par le tiroir et la page panier. */
export function CartLine({ item, pending, onUpdateQuantity, onRemove }: CartLineProps) {
  const { dict, locale } = useI18n();
  const { product } = item.variant;
  const cover = [...product.images].sort((a, b) => a.position - b.position)[0] ?? null;
  const lineTotal = (Number(product.price) * item.quantity).toFixed(2);
  const maxQuantity = Math.max(1, item.variant.stock);

  return (
    <article className="flex gap-4 py-5" aria-busy={pending || undefined}>
      <LocaleLink
        href={`/products/${product.slug}`}
        className="relative block size-24 shrink-0 overflow-hidden bg-paper sm:size-28"
      >
        <MediaImage src={cover?.url} alt={cover?.alt ?? product.name} sizes="112px" />
      </LocaleLink>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <LocaleLink
            href={`/products/${product.slug}`}
            className="link-line text-sm font-semibold leading-snug text-ink"
          >
            {product.name}
          </LocaleLink>
          <span className="shrink-0 text-sm tabular-nums text-ink">
            {formatPrice(lineTotal, locale)}
          </span>
        </div>

        <p className="mt-1 text-xs text-ink-muted">
          {dict.cart.color} : {localizeColor(item.variant.color, locale)} · {dict.cart.size} : {item.variant.size}
        </p>
        <p className="mt-0.5 text-xs tabular-nums text-ink-muted">
          {formatPrice(product.price, locale)}
        </p>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3">
          <QuantityStepper
            value={item.quantity}
            min={1}
            max={maxQuantity}
            disabled={pending || !item.variant.isActive}
            onChange={onUpdateQuantity}
            labels={{
              decrease: dict.cart.decrease,
              increase: dict.cart.increase,
              quantity: dict.cart.quantity,
            }}
          />
          <button
            type="button"
            onClick={onRemove}
            disabled={pending}
            className="inline-flex items-center gap-1.5 text-xs text-ink-muted transition-colors hover:text-danger disabled:opacity-40"
          >
            <Trash className="size-4" />
            {dict.cart.remove}
          </button>
        </div>
      </div>
    </article>
  );
}
