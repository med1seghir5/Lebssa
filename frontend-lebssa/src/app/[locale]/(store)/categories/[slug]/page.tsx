import { cacheLife } from "next/cache";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogSkeleton } from "@/features/products/components/catalog-browser";
import { CategoryBrowser } from "@/features/products/components/category-browser";
import { categoriesService } from "@/features/categories/services/categories.service";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { PageTransition } from "@/components/shared/page-transition";
import type { Category } from "@/types/catalog";

/** Catégorie lue côté serveur (nom + description) pour les métadonnées SEO. */
async function loadCategory(slug: string): Promise<Category | null> {
  "use cache";
  cacheLife("minutes");

  return categoriesService.get(slug).catch(() => null);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) {
    return {};
  }
  const dict = getDictionary(locale);
  const category = await loadCategory(slug);
  if (!category) {
    return { title: dict.products.title, description: dict.products.subtitle };
  }

  const description = category.description?.trim() || dict.products.subtitle;
  return {
    title: category.name,
    description,
    alternates: { canonical: `/${locale}/categories/${category.slug}` },
    openGraph: {
      type: "website",
      title: category.name,
      description,
      url: `/${locale}/categories/${category.slug}`,
    },
  };
}

export default function CategoryPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  return (
    <PageTransition><Suspense fallback={<CatalogSkeleton />}>
      <CategoryPageContent params={params} />
    </Suspense></PageTransition>
  );
}

async function CategoryPageContent({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const dict = getDictionary(locale);

  return (
    <Suspense fallback={<CatalogSkeleton label={dict.products.loading} />}>
      <CategoryBrowser key={slug} slug={slug} />
    </Suspense>
  );
}
