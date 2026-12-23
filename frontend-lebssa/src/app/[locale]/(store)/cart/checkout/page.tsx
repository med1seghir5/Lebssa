import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckoutFlow } from "@/features/checkout/components/checkout-flow";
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
  return { title: dict.checkout.title, description: dict.checkout.review.note };
}

/** Checkout : compte obligatoire, coordonnées, adresse, confirmation. */
export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }

  return <PageTransition><CheckoutFlow /></PageTransition>;
}
