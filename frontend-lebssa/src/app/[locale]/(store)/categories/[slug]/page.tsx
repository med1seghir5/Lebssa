import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogSkeleton } from "@/features/products/components/catalog-browser";
import { CategoryBrowser } from "@/features/products/components/category-browser";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { PageTransition } from "@/components/shared/page-transition";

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
