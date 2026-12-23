"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { AuthProvider } from "@/features/auth/components/auth-provider";
import { ShineDirector } from "@/components/shared/shine-director";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/fr";
import { I18nProvider } from "@/i18n/provider";

/**
 * Fournisseurs globaux : langue (dictionnaire + direction), préférence de mouvement
 * (`reducedMotion="user"` respecte `prefers-reduced-motion`) et session.
 */
export function AppProviders({
  locale,
  dict,
  children,
}: {
  locale: Locale;
  dict: Dictionary;
  children: ReactNode;
}) {
  return (
    <I18nProvider locale={locale} dict={dict}>
      <MotionConfig reducedMotion="user">
        <ShineDirector />
        <AuthProvider>{children}</AuthProvider>
      </MotionConfig>
    </I18nProvider>
  );
}
