"use client";

import { MediaImage } from "@/components/shared/media";
import { formatPrice } from "@/i18n/format";
import { LocaleLink } from "@/i18n/link";
import { useI18n } from "@/i18n/provider";
import type { Product } from "@/types/catalog";

/**
 * Tuile produit façon Icebug : image carrée sur fond #ececec, image secondaire
 * révélée au survol, étiquette mono en blanc fondu (mix-blend difference) en
 * haut à gauche, puis nom, colorway/catégorie et prix mono empilés à gauche.
 */
export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const { dict, locale } = useI18n();
  const [cover, second] = product.images;
  const soldOut =
    product.variants.length > 0 &&
    product.variants.every((variant) => !variant.isActive || variant.stock <= 0);

  return (
    <article className="group relative">
      <LocaleLink
        href={`/products/${product.slug}`}
        aria-label={`${dict.products.card.view} — ${product.name}`}
        className="flex h-full flex-col focus-visible:outline-none"
      >
        <div className="media-frame bg-white">
          <MediaImage
            src={cover?.url}
            alt={cover?.alt ?? product.name}
            sizes="(min-width: 1024px) 20vw, 50vw"
            priority={priority}
            className="transition-transform duration-500 ease-[var(--ease-out-quart)] group-hover:scale-[1.03]"
          />
          {second ? (
            <MediaImage
              src={second.url}
              alt=""
              sizes="(min-width: 1024px) 20vw, 50vw"
              className="opacity-0 transition-opacity duration-200 ease-[var(--ease-out-expo)] group-hover:opacity-100"
            />
          ) : null}

          {soldOut ? (
            <span className="pointer-events-none absolute start-3.5 top-3 z-[2] font-mono text-xs uppercase leading-normal text-white mix-blend-difference">
              {dict.products.card.outOfStock}
            </span>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col gap-1 px-1.5 pb-5 pt-3.5">
          <h3 className="text-[15px] font-medium leading-tight text-ink">
            <span className="underline-offset-4 group-hover:underline">{product.name}</span>
          </h3>
          {product.category ? (
            <p className="text-[13px] leading-snug text-ink-muted">{product.category.name}</p>
          ) : null}
          <p className="mt-1.5 font-mono text-xs leading-normal text-ink">
            {formatPrice(product.price, locale)}
          </p>
        </div>
      </LocaleLink>
    </article>
  );
}

/** Squelette d'une tuile produit (même géométrie, aucun décalage). */
export function ProductCardSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="media-frame skeleton" />
      <div className="space-y-2 px-1.5 pb-5 pt-3.5">
        <div className="skeleton h-3.5 w-28" />
        <div className="skeleton h-3 w-16" />
        <div className="skeleton mt-2 h-3 w-12" />
      </div>
    </div>
  );
}
