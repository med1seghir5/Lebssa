"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { localeMeta, type Locale } from "./config";
import type { Dictionary } from "./dictionaries/fr";

interface I18nValue {
  locale: Locale;
  dir: "ltr" | "rtl";
  dict: Dictionary;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({
  locale,
  dict,
  children,
}: {
  locale: Locale;
  dict: Dictionary;
  children: ReactNode;
}) {
  const value = useMemo<I18nValue>(
    () => ({ locale, dir: localeMeta[locale].dir, dict }),
    [locale, dict],
  );

  return <I18nContext value={value}>{children}</I18nContext>;
}

export function useI18n(): I18nValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used inside <I18nProvider>");
  }
  return context;
}
