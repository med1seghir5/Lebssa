import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  ProductDetail,
  ProductDetailSkeleton,
} from "@/features/products/components/product-detail";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { PageTransition } from "@/components/shared/page-transition";

/** Fiche produit (PDP) : galerie photo / visionneuse 3D, variantes réelles, ajout au panier. */
export default function ProductPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  return (
    <PageTransition><Suspense fallback={<ProductDetailSkeleton label="…" />}>
      <ProductPageContent params={params} />
    </Suspense></PageTransition>
  );
}

async function ProductPageContent({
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
    <Suspense fallback={<ProductDetailSkeleton label={dict.product.loading} />}>
      <ProductDetail key={slug} slug={slug} />
    </Suspense>
  );
}
