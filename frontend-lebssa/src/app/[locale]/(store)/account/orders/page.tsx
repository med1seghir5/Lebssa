import type { Metadata } from "next";
import { OrdersList } from "@/features/orders/components/orders-list";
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
  return { title: getDictionary(locale).orders.title };
}

export default function AccountOrdersPage() {
  return <PageTransition><OrdersList /></PageTransition>;
}
