import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminProductsView } from "@/features/products/components/admin-products-view";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { PageTransition } from "@/components/shared/page-transition";

// Garde d'affichage dans AdminShell : la navigation attend la session avant de rendre la page.
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    return {};
  }
  return { title: getDictionary(locale).admin.modules.products.title };
}

export default async function AdminProductsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }

  return <PageTransition><AdminProductsView /></PageTransition>;
}
