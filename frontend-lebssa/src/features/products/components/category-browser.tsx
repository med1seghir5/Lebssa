"use client";

import { useCategories } from "@/features/categories/hooks/use-categories";
import { useI18n } from "@/i18n/provider";
import { CatalogBrowser } from "./catalog-browser";

/**
 * Page catégorie : reprend la liste produits en fixant la catégorie au segment d'URL.
 * Le nom et la description viennent de `GET /api/categories` quand l'API répond.
 */
export function CategoryBrowser({ slug }: { slug: string }) {
  const { dict } = useI18n();
  const { categories } = useCategories();
  const category = categories.find((item) => item.slug === slug) ?? null;

  return (
    <CatalogBrowser
      categorySlug={slug}
      title={category?.name ?? dict.products.title}
      subtitle={category?.description ?? dict.products.subtitle}
    />
  );
}
