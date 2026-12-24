import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cacheLife } from "next/cache";
import { BestSellersSection, BEST_SELLERS_QUERY } from "@/components/sections/best-sellers";
import { EditorialLookbook } from "@/components/sections/editorial-lookbook";
import { HeroSection } from "@/components/sections/hero-section";
import { ManifestoSection } from "@/components/sections/manifesto-section";
import { NewArrivalsSection, NEW_ARRIVALS_QUERY } from "@/components/sections/new-arrivals";
import { NewsletterSection } from "@/components/sections/newsletter";
import { PromotionsSection } from "@/components/sections/promotions";
import { PromotionalBanner } from "@/components/sections/promotional-banner";
import { ShopByCategory } from "@/components/sections/shop-by-category";
import { categoriesService } from "@/features/categories/services/categories.service";
import { productsService } from "@/features/products/services/products.service";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { PageTransition } from "@/components/shared/page-transition";
import type { Paginated } from "@/types/api";
import type { Category, Product } from "@/types/catalog";

/**
 * Données Catalog de l'accueil (nouveautés, meilleures ventes, catégories) lues
 * côté serveur et mises en cache 1 min côté Next : le HTML prérendu les contient,
 * donc plus d'aller-retour navigateur → API après hydratation. Échec API → `null`
 * et les sections reprennent leur chargement client.
 */
async function loadHomeCatalog(): Promise<{
  newest: Paginated<Product> | null;
  bestSellers: Paginated<Product> | null;
  categories: Category[] | null;
}> {
  "use cache";
  cacheLife("minutes");

  const [newest, bestSellers, categories] = await Promise.all([
    productsService.list(NEW_ARRIVALS_QUERY).catch(() => null),
    productsService.list(BEST_SELLERS_QUERY).catch(() => null),
    categoriesService.list().catch(() => null),
  ]);
  return { newest, bestSellers, categories };
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    return {};
  }
  const dict = getDictionary(locale);
  return {
    title: { absolute: dict.meta.title },
    description: dict.meta.description,
  };
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  const dict = getDictionary(locale);
  const catalog = await loadHomeCatalog();

  /* Composition de l'accueil : Announcement Bar, Header et Footer sont portés
     par le layout `(store)` ; ici le Hero, puis Promotions, Shop by Category, New Arrivals,
     Editorial / Lookbook, La boutique (Manifeste), Best Sellers, Promotional Banner et Newsletter. */
  return (
    <PageTransition><>
      <HeroSection copy={dict.hero} />
      <PromotionsSection copy={dict.promotions} />
      <ShopByCategory initialCategories={catalog.categories ?? undefined} />
      <NewArrivalsSection copy={dict.newArrivals} initialData={catalog.newest ?? undefined} />
      <EditorialLookbook copy={dict.lookbook} />
      <ManifestoSection copy={dict.manifesto} />
      <BestSellersSection copy={dict.bestSellers} initialData={catalog.bestSellers ?? undefined} />
      <PromotionalBanner copy={dict.promo} />
      <NewsletterSection />
    </></PageTransition>
  );
}
