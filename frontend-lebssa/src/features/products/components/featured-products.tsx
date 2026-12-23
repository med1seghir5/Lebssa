"use client";

import { useCallback } from "react";
import { buttonClassName } from "@/components/ui/button";
import { ArrowEnd } from "@/components/ui/icons";
import { LinkButton } from "@/components/ui/link-button";
import { StatePanel } from "@/components/ui/state-panel";
import { useResource } from "@/hooks/use-resource";
import { LocaleLink } from "@/i18n/link";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";
import { isUnavailableError } from "@/lib/api-client";
import { productsService } from "../services/products.service";
import { ProductCard, ProductCardSkeleton } from "./product-card";

const QUERY = { pageSize: 5, sort: "newest" as const };

/**
 * Sélection de la page d'accueil — slider produit façon Icebug : barre de titre
 * mono (titre à gauche, « Tout voir » souligné à droite) puis rangée de cinq
 * tuiles carrées. Chargement → squelettes ; catalogue absent → état éditorial.
 */
export function FeaturedProducts() {
  const { dict, locale } = useI18n();
  const loader = useCallback((signal: AbortSignal) => productsService.list(QUERY, signal), []);
  const resource = useResource(loader, []);

  const items = resource.data?.items ?? [];

  return (
    <section aria-labelledby="featured-title" className="bg-canvas">
      <div className="shell pb-24 pt-16 lg:pb-36 lg:pt-24">
        {/* Barre de titre mono, comme ModuleProductSlider */}
        <div className="flex items-center justify-between gap-6 pb-4">
          <h2
            id="featured-title"
            className="font-mono text-xs uppercase leading-snug tracking-[0.03em] text-ink"
          >
            {dict.featured.eyebrow} — {dict.featured.title}
          </h2>
          <LocaleLink
            href="/products"
            className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs uppercase tracking-[0.03em] text-ink-muted underline underline-offset-4 transition-colors hover:text-ink hover:no-underline"
          >
            {dict.featured.cta}
            <ArrowEnd className="size-3.5" />
          </LocaleLink>
        </div>

        <div className="border-t border-line pt-6 lg:pt-8">
          {resource.status === "loading" ? (
            <div
              role="status"
              aria-label={dict.featured.loading}
              className="grid grid-cols-2 gap-x-4 gap-y-12 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-6"
            >
              {[0, 1, 2, 3, 4].map((key) => (
                <ProductCardSkeleton key={key} />
              ))}
            </div>
          ) : null}

          {resource.status === "error" ? (
            isUnavailableError(resource.error) ? (
              <StatePanel
                title={dict.products.unavailable.title}
                body={dict.products.unavailable.body}
                action={
                  <LinkButton href={localePath(locale, "/products")} variant="outline">
                    {dict.featured.cta}
                  </LinkButton>
                }
              />
            ) : (
              <StatePanel
                role="alert"
                title={dict.products.error.title}
                body={dict.products.error.body}
                action={
                  <button type="button" onClick={resource.reload} className={buttonClassName({ variant: "outline" })}>
                    {dict.common.retry}
                  </button>
                }
              />
            )
          ) : null}

          {resource.status === "success" && items.length === 0 ? (
            <StatePanel
              title={dict.products.unavailable.title}
              body={dict.products.unavailable.body}
              action={
                <LinkButton href={localePath(locale, "/products")} variant="outline">
                  {dict.featured.cta}
                </LinkButton>
              }
            />
          ) : null}

          {resource.status === "success" && items.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-12 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-6">
              {items.slice(0, 5).map((product, index) => (
                <ProductCard key={product.id} product={product} priority={index < 2} />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
