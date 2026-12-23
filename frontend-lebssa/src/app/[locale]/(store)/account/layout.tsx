import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AccountShell } from "@/features/account/components/account-shell";
import { isLocale } from "@/i18n/config";

/** Espace compte (profil, commandes) — gardé côté affichage, revérifié par le Backend API. */
export default async function AccountLayout({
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

  return <AccountShell>{children}</AccountShell>;
}
