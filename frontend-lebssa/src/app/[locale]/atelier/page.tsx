import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AtelierView } from "@/features/atelier/components/atelier-view";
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
    title: dict.atelier.title,
    description: dict.atelier.subtitle,
    robots: { index: false, follow: false },
  };
}

/** Atelier — référence interne du design system et de la visionneuse 3D. */
export default async function AtelierPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }

  return (
    <PageTransition><main className="min-h-svh">
      <AtelierView />
    </main></PageTransition>
  );
}
