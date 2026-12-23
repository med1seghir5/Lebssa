import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { CartDrawer } from "@/features/cart/components/cart-drawer";
import { CartProvider } from "@/features/cart/components/cart-provider";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";

/** Coquille du storefront public : chrome fixe (bandeau + en-tête), pied de page, panier. */
export default async function StoreLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  const dict = getDictionary(locale);

  return (
    <CartProvider>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:bg-ink focus:px-5 focus:py-3 focus:font-mono focus:text-xs focus:uppercase focus:text-canvas"
      >
        {dict.common.skipToContent}
      </a>
      {/* Chrome fixe : bandeau 32 px + en-tête 56 px (--header-h = 88 px) */}
      <div className="fixed inset-x-0 top-0 z-50">
        <AnnouncementBar items={dict.announcement} />
        <Header />
      </div>
      <div className="flex min-h-svh flex-col pt-[var(--header-h)]">
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer />
      </div>
      <CartDrawer />
    </CartProvider>
  );
}
