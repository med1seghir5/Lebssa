import { cacheLife } from "next/cache";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  ProductDetail,
  ProductDetailSkeleton,
} from "@/features/products/components/product-detail";
import { productsService } from "@/features/products/services/products.service";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { PageTransition } from "@/components/shared/page-transition";
import type { Product } from "@/types/catalog";

/** Fiche article lue côté serveur et mise en cache 1 min côté Next (échec → chargement client). */
async function loadProduct(slug: string): Promise<Product | null> {
  "use cache";
  cacheLife("minutes");

  return productsService.get(slug).catch(() => null);
}

/** Métadonnées SEO de la fiche article : titre, description, URL canonique, image Open Graph. */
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
  const product = await loadProduct(slug);
  if (!product) {
    return { title: dict.products.title, description: dict.products.subtitle };
  }

  const description = product.description?.trim() || dict.products.subtitle;
  const image = product.images[0]?.url;

  return {
    title: product.name,
    description,
    alternates: { canonical: `/${locale}/products/${product.slug}` },
    openGraph: {
      type: "website",
      title: product.name,
      description,
      url: `/${locale}/products/${product.slug}`,
      ...(image ? { images: [{ url: image, alt: product.name }] } : {}),
    },
  };
}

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
  const product = await loadProduct(slug);

  return (
    <Suspense fallback={<ProductDetailSkeleton label={dict.product.loading} />}>
      <ProductDetail key={slug} slug={slug} initialProduct={product ?? undefined} />
    </Suspense>
  );
}
