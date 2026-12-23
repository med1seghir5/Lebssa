import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductDetailSkeleton } from "@/features/products/components/product-detail";
import { PromoSweatDetail } from "@/features/products/components/promo-sweat-detail";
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
    title: dict.promotions.page.eyebrow,
    description: dict.promotions.body,
  };
}

/** Fiche du sweat en promotion (−50 %) : coloris, taille, ajout au panier. */
export default async function PromoSweatPage({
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
    <PageTransition><Suspense fallback={<ProductDetailSkeleton label={dict.product.loading} />}>
      <PromoSweatDetail />
    </Suspense></PageTransition>
  );
}
