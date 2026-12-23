import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogBrowser, CatalogSkeleton } from "@/features/products/components/catalog-browser";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { PageTransition } from "@/components/shared/page-transition";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    return {};
  }
  const dict = getDictionary(locale);
  return {
    title: dict.products.title,
    description: dict.products.subtitle,
  };
}

/** Liste produits (PLP) : la lecture des paramètres d'URL est isolée dans Suspense. */
export default async function ProductsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const dict = getDictionary(locale);

  return (
    <PageTransition><Suspense fallback={<CatalogSkeleton label={dict.products.loading} />}>
      <CatalogBrowser />
    </Suspense></PageTransition>
  );
}
