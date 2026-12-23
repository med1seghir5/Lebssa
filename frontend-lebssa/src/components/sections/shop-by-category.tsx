"use client";

import Image from "next/image";
import { buttonClassName } from "@/components/ui/button";
import { Reveal, RevealLi } from "@/components/shared/reveal";
import { ArrowEnd } from "@/components/ui/icons";
import { StatePanel } from "@/components/ui/state-panel";
import { useCategories } from "@/features/categories/hooks/use-categories";
import { LocaleLink } from "@/i18n/link";
import { useI18n } from "@/i18n/provider";
import type { Category } from "@/types/catalog";

/** Au-delà, la grille passe sur deux rangées de tuiles. */
const MAX_TILES = 8;

/** Photo de famille par slug, servie par Cloudinary (`lebssa/products/...`). */
const CATEGORY_PHOTOS: Record<string, string> = {
  chaussures: "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products/chaussures/01-baskets-blanches-classiques.png",
  "t-shirt": "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products/coloris/05-tshirt-bleu-sans-mannequin.png",
  veste: "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products/coloris/03-veste-jean-noir-sans-mannequin.png",
  pantalon: "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products/studio-white/08-jean-indigo.png",
  sweat: "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products/coloris/01-sweat-noir-sans-mannequin.png",
  doudoune: "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products/doudounes/01-doudoune-noire-blanche.png",
};

/**
 * Achat par catégorie : tuiles portrait 4:5 (ratio des visuels studio, donc
 * photo entière sans rognage), nom de famille en titre d'affichage et flèche
 * de fin de ligne. Les tuiles avec photo sont sur fond blanc et texte encre
 * sombre dans les deux thèmes (voile blanc) pour que le visuel reste lisible.
 * Les catégories viennent du Catalog (`GET /api/categories`), avec repli sur
 * les familles du dictionnaire quand l'API ne répond pas.
 */
export function ShopByCategory({ initialCategories }: { initialCategories?: Category[] }) {
  const { dict } = useI18n();
  const copy = dict.shopByCategory;
  const { categories, status, reload } = useCategories(initialCategories);
  const tiles = categories.slice(0, MAX_TILES);

  return (
    <section
      id="categories"
      aria-labelledby="categories-title"
      className="border-t border-line bg-canvas"
    >
      <div className="shell pb-20 pt-16 lg:pb-28 lg:pt-24">
        <Reveal className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div>
            <h2 id="categories-title" className="display display-xl mt-3 max-w-[18ch] text-ink">
              {copy.title}
            </h2>
          </div>
        </Reveal>

        <div className="mt-8 pt-8 lg:mt-10">
          {status === "loading" ? (
            <div
              role="status"
              aria-label={copy.loading}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              {[0, 1, 2, 3].map((key) => (
                <div key={key} aria-hidden="true" className="skeleton aspect-[4/5]" />
              ))}
            </div>
          ) : null}

          {status === "unavailable" || (status === "ready" && tiles.length === 0) ? (
            <StatePanel eyebrow={copy.eyebrow} title={copy.pending.title} body={copy.pending.body} />
          ) : null}

          {status === "error" ? (
            <StatePanel
              role="alert"
              eyebrow={copy.eyebrow}
              title={copy.error.title}
              body={copy.error.body}
              action={
                <button
                  type="button"
                  onClick={reload}
                  className={buttonClassName({ variant: "outline" })}
                >
                  {dict.common.retry}
                </button>
              }
            />
          ) : null}

          {status === "ready" && tiles.length > 0 ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {tiles.map((category, index) => {
                const photo = CATEGORY_PHOTOS[category.slug];
                return (
                  <RevealLi key={category.id} delay={index * 0.06}>
                    <LocaleLink
                      href={`/categories/${category.slug}`}
                      className={
                        photo
                          ? "group relative flex aspect-[4/5] flex-col justify-between overflow-hidden border border-line bg-white p-6 text-night transition-colors duration-300 ease-[var(--ease-out-expo)] hover:border-night focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
                          : "group relative flex aspect-[4/5] flex-col justify-between overflow-hidden border border-line bg-paper p-6 text-ink transition-colors duration-300 ease-[var(--ease-out-expo)] hover:border-ink hover:bg-paper-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
                      }
                    >
                      {photo ? (
                        <>
                          <Image
                            src={photo}
                            alt=""
                            fill
                            sizes="(min-width: 1024px) 24vw, (min-width: 640px) 50vw, 100vw"
                            className="object-cover object-center transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-[1.03]"
                          />
                          <span
                            aria-hidden="true"
                            className="absolute inset-x-0 top-0 h-28 bg-linear-to-b from-white via-white/85 to-transparent"
                          />
                        </>
                      ) : null}
                      <span className="relative flex items-end justify-between gap-4">
                        <span className="min-w-0">
                          <span className="display display-md block">
                            {category.name}
                          </span>
                          {category.description ? (
                            <span
                              className={`mt-2 line-clamp-2 block text-[13px] leading-relaxed ${photo ? "text-night/70" : "text-ink-muted"}`}
                            >
                              {category.description}
                            </span>
                          ) : null}
                        </span>
                        <ArrowEnd className="size-4 shrink-0 transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
                      </span>
                    </LocaleLink>
                  </RevealLi>
                );
              })}
            </ul>
          ) : null}
        </div>
      </div>
    </section>
  );
}
