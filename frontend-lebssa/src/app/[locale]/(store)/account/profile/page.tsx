import type { Metadata } from "next";
import { ProfileView } from "@/features/account/components/profile-view";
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
  return { title: getDictionary(locale).account.profile.title };
}

export default function AccountProfilePage() {
  return <PageTransition><ProfileView /></PageTransition>;
}
