import { notFound, redirect } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/i18n/paths";

/** `/account` → profil du compte. */
export default async function AccountIndexPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }

  redirect(localePath(locale, "/account/profile"));
}
