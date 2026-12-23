import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";

/** Pages d'authentification (connexion, inscription, mot de passe) — hors storefront. */
export default async function AuthLayout({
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

  return (
    <AuthShell locale={locale} dict={getDictionary(locale)}>
      {children}
    </AuthShell>
  );
}
