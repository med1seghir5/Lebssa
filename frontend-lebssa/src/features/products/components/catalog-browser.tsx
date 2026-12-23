"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useRef } from "react";
import { buttonClassName } from "@/components/ui/button";
import { ArrowEnd, ArrowStart } from "@/components/ui/icons";
import { LinkButton } from "@/components/ui/link-button";
import { SelectPill } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatePanel } from "@/components/ui/state-panel";
import { useCategories } from "@/features/categories/hooks/use-categories";
import { LocaleLink } from "@/i18n/link";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";
import { isUnavailableError } from "@/lib/api-client";
import { cn, interpolate } from "@/lib/utils";
import type { ProductSort } from "@/types/catalog";
import { useProductList } from "../hooks/use-products";
import { ProductCard, ProductCardSkeleton } from "./product-card";

const PAGE_SIZE = 12;

const SORT_VALUES: ProductSort[] = ["newest", "price-asc", "price-desc", "name-asc"];

function isProductSort(value: string): value is ProductSort {
  return (SORT_VALUES as string[]).includes(value);
}

export interface CatalogBrowserProps {
  /** Fige la catégorie (page catégorie) au lieu de lire `?category=` dans l'URL. */
  categorySlug?: string;
  /** Titre affiché ; par défaut le titre de la boutique. */
  title?: string;
  subtitle?: string;
}

/**
 * Liste produits (PLP) : filtres par catégorie, tri, recherche et pagination
 * entièrement portés par l'URL (liens partageables, retour navigateur préservé).
 * Sans filtre et sans article en ligne, l'état éditorial « collection à venir » s'affiche.
 */
export function CatalogBrowser({ categorySlug, title, subtitle }: CatalogBrowserProps) {
  const { dict, locale } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const sectionRef = useRef<HTMLElement>(null);
  const { categories } = useCategories();

  const search = searchParams.get("search")?.trim() ?? "";
  const sortParam = searchParams.get("sort") ?? "newest";
  const sort: ProductSort = isProductSort(sortParam) ? sortParam : "newest";
  const page = Math.max(1, Math.floor(Number(searchParams.get("page") ?? "1")) || 1);
  const categoryParam = categorySlug ?? (searchParams.get("category")?.trim() || undefined);
  const showCategoryFilter = !categorySlug;

  const basePath = categorySlug ? `/categories/${categorySlug}` : "/products";

  const query = useMemo(
    () => ({
      search: search || undefined,
      category: categoryParam || undefined,
      sort,
      page,
      pageSize: PAGE_SIZE,
    }),
    [search, categoryParam, sort, page],
  );

  const resource = useProductList(query);

  const updateParams = useCallback(
    (patch: Record<string, string | null>, resetPage = true) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === "") {
          next.delete(key);
        } else {
          next.set(key, value);
        }
      }
      if (resetPage) {
        next.delete("page");
      }
      const qs = next.toString();
      router.push(`${localePath(locale, basePath)}${qs ? `?${qs}` : ""}`, { scroll: false });
    },
    [searchParams, router, locale, basePath],
  );

  const clearFilters = useCallback(() => {
    router.push(localePath(locale, basePath), { scroll: false });
  }, [router, locale, basePath]);

  const goToPage = useCallback(
    (nextPage: number) => {
      updateParams({ page: nextPage <= 1 ? null : String(nextPage) }, false);
      sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    [updateParams],
  );

  const sortOptions = [
    { value: "newest", label: dict.products.sort.newest },
    { value: "price-asc", label: dict.products.sort.priceAsc },
    { value: "price-desc", label: dict.products.sort.priceDesc },
    { value: "name-asc", label: dict.products.sort.nameAsc },
  ];

  const hasActiveFilters = Boolean(search || categoryParam || (showCategoryFilter && searchParams.get("category")));
  const data = resource.data;
  const items = data?.items ?? [];
  const totalPages = data?.totalPages ?? 1;

  return (
    <section ref={sectionRef} aria-labelledby="catalog-title" className="scroll-mt-[calc(var(--header-h,68px)+1rem)] bg-canvas">
      <div className="shell pt-10 pb-24 lg:pt-14 lg:pb-32">
        <header>
          {categorySlug ? (
            <LocaleLink
              href="/products"
              className="eyebrow inline-flex items-center gap-2 text-ink-muted transition-colors hover:text-ink"
            >
              <ArrowStart className="size-3.5" />
              {dict.product.backToShop}
            </LocaleLink>
          ) : (
            <p className="eyebrow text-ink-muted">{dict.products.eyebrow}</p>
          )}
          <div className="mt-5 grid gap-5 lg:grid-cols-12 lg:items-end">
            <h1 id="catalog-title" className="display display-xl text-ink lg:col-span-7">
              {title ?? dict.products.title}
            </h1>
            <p className="max-w-md text-pretty text-[15px] leading-relaxed text-ink-soft lg:col-span-5 lg:justify-self-end">
              {search ? interpolate(dict.products.resultsFor, { query: search }) : (subtitle ?? dict.products.subtitle)}
            </p>
          </div>
        </header>

        {/* Barre de contrôle : sticky sous l'en-tête pour garder filtres et tri à portée. */}
        <div className="sticky top-[var(--header-h,68px)] z-20 -mx-5 mt-10 border-y border-line bg-canvas/95 px-5 backdrop-blur-md sm:-mx-10 sm:px-10 lg:-mx-16 lg:px-16">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3">
            {showCategoryFilter ? (
              <div
                role="group"
                aria-label={dict.products.categoryLabel}
                className="no-scrollbar -mx-1 flex min-w-0 flex-1 items-center gap-2 overflow-x-auto px-1 py-1"
              >
                <FilterPill active={!categoryParam} onClick={() => updateParams({ category: null })}>
                  {dict.products.allCategories}
                </FilterPill>
                {categories.map((category) => (
                  <FilterPill
                    key={category.id}
                    active={categoryParam === category.slug}
                    onClick={() => updateParams({ category: category.slug })}
                  >
                    {category.name}
                  </FilterPill>
                ))}
              </div>
            ) : (
              <div className="flex-1" />
            )}

            <div className="flex items-center gap-3">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="link-line text-[10px] font-bold uppercase tracking-[0.16em] text-ink-soft transition-colors hover:text-ink"
                >
                  {dict.products.clear}
                </button>
              ) : null}
              <SelectPill
                aria-label={dict.products.sortLabel}
                value={sort}
                options={sortOptions}
                onChange={(event) => updateParams({ sort: event.target.value === "newest" ? null : event.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="mt-8">
          {resource.status === "loading" ? (
            <div role="status" aria-label={dict.products.loading}>
              <Skeleton className="h-3 w-24" />
              <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
                {Array.from({ length: 8 }, (_, index) => (
                  <ProductCardSkeleton key={index} />
                ))}
              </div>
            </div>
          ) : null}

          {resource.status === "error" ? (
            isUnavailableError(resource.error) ? (
              <StatePanel
                eyebrow={dict.products.eyebrow}
                title={dict.products.unavailable.title}
                body={dict.products.unavailable.body}
              />
            ) : (
              <StatePanel
                role="alert"
                eyebrow={dict.products.eyebrow}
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
            hasActiveFilters ? (
              <StatePanel
                eyebrow={dict.products.eyebrow}
                title={dict.products.empty.title}
                body={dict.products.empty.body}
                action={
                  <button type="button" onClick={clearFilters} className={buttonClassName({ variant: "outline" })}>
                    {dict.products.clear}
                  </button>
                }
              />
            ) : (
              <StatePanel
                eyebrow={dict.products.eyebrow}
                title={dict.products.unavailable.title}
                body={dict.products.unavailable.body}
              />
            )
          ) : null}

          {resource.status === "success" && items.length > 0 ? (
            <>
              <p className="eyebrow text-ink-muted">
                {dict.products.countLabel} · {String(data?.total ?? items.length).padStart(2, "0")}
              </p>
              <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-14">
                {items.map((product, index) => (
                  <ProductCard key={product.id} product={product} priority={page === 1 && index < 4} />
                ))}
              </div>

              {totalPages > 1 ? (
                <nav
                  aria-label={dict.products.pagination.pageLabel
                    .replace("{page}", String(page))
                    .replace("{total}", String(totalPages))}
                  className="mt-16 flex items-center justify-between gap-4 border-t border-line pt-8"
                >
                  <button
                    type="button"
                    onClick={() => goToPage(page - 1)}
                    disabled={page <= 1}
                    className={buttonClassName({ variant: "outline", size: "sm" })}
                  >
                    <ArrowStart className="size-3.5" />
                    {dict.products.pagination.previous}
                  </button>
                  <p className="eyebrow text-ink-muted" aria-current="page">
                    {interpolate(dict.products.pagination.pageLabel, { page, total: totalPages })}
                  </p>
                  <button
                    type="button"
                    onClick={() => goToPage(page + 1)}
                    disabled={page >= totalPages}
                    className={buttonClassName({ variant: "outline", size: "sm" })}
                  >
                    {dict.products.pagination.next}
                    <ArrowEnd className="size-3.5" />
                  </button>
                </nav>
              ) : null}
            </>
          ) : null}
        </div>

        {resource.status === "success" && items.length > 0 && categorySlug ? (
          <div className="mt-16 flex justify-center">
            <LinkButton href={localePath(locale, "/products")} variant="outline">
              {dict.products.allCategories}
              <ArrowEnd className="size-4" />
            </LinkButton>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function FilterPill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "h-10 shrink-0 whitespace-nowrap rounded-xs border px-4 font-mono text-[11px] font-medium uppercase tracking-[0.08em] transition-colors duration-300",
        active
          ? "border-ink bg-ink text-canvas"
          : "border-line-strong text-ink-soft hover:border-ink hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

/** Squelette de page liste (fallback Suspense avant lecture des paramètres d'URL). */
export function CatalogSkeleton({ label }: { label?: string }) {
  return (
    <section className="bg-canvas">
      <div className="shell pt-10 pb-24 lg:pt-14 lg:pb-32">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-6 h-12 w-64 max-w-full" />
        <div className="mt-10 flex items-center justify-between gap-4 border-y border-line py-4">
          <Skeleton className="h-10 w-48 rounded-xs" />
          <Skeleton className="h-10 w-36 rounded-xs" />
        </div>
        <div role="status" aria-label={label} className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
          {Array.from({ length: 8 }, (_, index) => (
            <ProductCardSkeleton key={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
