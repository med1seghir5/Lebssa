import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BestSellersSection } from "@/components/sections/best-sellers";
import { EditorialLookbook } from "@/components/sections/editorial-lookbook";
import { HeroSection } from "@/components/sections/hero-section";
import { NewArrivalsSection } from "@/components/sections/new-arrivals";
import { NewsletterSection } from "@/components/sections/newsletter";
import { PromotionsSection } from "@/components/sections/promotions";
import { PromotionalBanner } from "@/components/sections/promotional-banner";
import { ShopByCategory } from "@/components/sections/shop-by-category";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { PageTransition } from "@/components/shared/page-transition";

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

  /* Composition de l'accueil : Announcement Bar, Header et Footer sont portés
     par le layout `(store)` ; ici le Hero, puis Promotions, Shop by Category, New Arrivals,
     Editorial / Lookbook, Best Sellers, Promotional Banner et Newsletter. */
  return (
    <PageTransition><>
      <HeroSection copy={dict.hero} />
      <PromotionsSection copy={dict.promotions} />
      <ShopByCategory />
      <NewArrivalsSection copy={dict.newArrivals} />
      <EditorialLookbook copy={dict.lookbook} />
      <BestSellersSection copy={dict.bestSellers} />
      <PromotionalBanner copy={dict.promo} />
      <NewsletterSection />
    </></PageTransition>
  );
}
