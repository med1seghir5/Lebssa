"use client";

import { useCallback } from "react";
import { buttonClassName } from "@/components/ui/button";
import { ArrowEnd } from "@/components/ui/icons";
import { LinkButton } from "@/components/ui/link-button";
import { Reveal } from "@/components/shared/reveal";
import { StatePanel } from "@/components/ui/state-panel";
import { useResource } from "@/hooks/use-resource";
import { LocaleLink } from "@/i18n/link";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";
import { isUnavailableError } from "@/lib/api-client";
import type { Paginated } from "@/types/api";
import type { Product, ProductListQuery } from "@/types/catalog";
import { productsService } from "../services/products.service";
import { ProductCard, ProductCardSkeleton } from "./product-card";

/** Nombre de tuiles d'une rangée d'accueil. */
const RAIL_SIZE = 4;
const GRID = "grid grid-cols-2 gap-x-4 gap-y-12 sm:grid-cols-4 lg:gap-x-6";

export interface ProductRailProps {
  /** Ancre de section et base de l'`aria-labelledby`. */
  id: string;
  eyebrow: string;
  title: string;
  cta: string;
  loading: string;
  /** Requête catalogue (constante de module : sa clé pilote le chargement). */
  query: ProductListQuery;
  /** Première page déjà chargée côté serveur (`use cache`) : pas de fetch initial. */
  initialData?: Paginated<Product>;
}

/**
 * Rangée produit de la page d'accueil (Nouveautés, Meilleures ventes) :
 * en-tête éditorial (étiquette mono + titre d'affichage + « Tout voir ») puis
 * grille de quatre tuiles carrées. Chargement → squelettes ; catalogue absent
 * ou vide → état éditorial ; erreur réseau → message + réessayer. Aucune
 * donnée d'exemple.
 */
export function ProductRail({ id, eyebrow, title, cta, loading, query, initialData }: ProductRailProps) {
  const { dict, locale } = useI18n();
  const loader = useCallback(
    (signal: AbortSignal) => productsService.list(query, signal),
    [query],
  );
  const resource = useResource(loader, [query], true, initialData);

  const items = resource.data?.items ?? [];

  return (
    <section id={id} aria-labelledby={`${id}-title`} className="bg-canvas">
      <div className="shell pb-20 pt-16 lg:pb-28 lg:pt-24">
        <Reveal className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div>
            <h2 id={`${id}-title`} className="display display-lg mt-3 max-w-[18ch] text-ink">
              {title}
            </h2>
          </div>
          <LocaleLink
            href="/products"
            className="group inline-flex shrink-0 items-center gap-2 font-mono text-xs uppercase tracking-[0.03em] text-ink underline-offset-4 hover:underline"
          >
            <span>{cta}</span>
            <ArrowEnd className="size-3.5 transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
          </LocaleLink>
        </Reveal>

        <div className="mt-8 border-t border-line pt-8 lg:mt-10">
          {resource.status === "loading" ? (
            <div role="status" aria-label={loading} className={GRID}>
              {Array.from({ length: RAIL_SIZE }, (_, key) => (
                <ProductCardSkeleton key={key} />
              ))}
            </div>
          ) : null}

          {resource.status === "error" ? (
            isUnavailableError(resource.error) ? (
              <StatePanel
                eyebrow={eyebrow}
                title={dict.products.unavailable.title}
                body={dict.products.unavailable.body}
                action={
                  <LinkButton href={localePath(locale, "/products")} variant="outline">
                    {cta}
                  </LinkButton>
                }
              />
            ) : (
              <StatePanel
                role="alert"
                eyebrow={eyebrow}
                title={dict.products.error.title}
                body={dict.products.error.body}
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

          {resource.status === "success" && items.length === 0 ? (
            <StatePanel
              eyebrow={eyebrow}
              title={dict.products.unavailable.title}
              body={dict.products.unavailable.body}
              action={
                <LinkButton href={localePath(locale, "/products")} variant="outline">
                  {cta}
                </LinkButton>
              }
            />
          ) : null}

          {resource.status === "success" && items.length > 0 ? (
            <div className={GRID}>
              {items.slice(0, RAIL_SIZE).map((product, index) => (
                <Reveal key={product.id} delay={index * 0.07}>
                  <ProductCard product={product} priority={index < 2} />
                </Reveal>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
