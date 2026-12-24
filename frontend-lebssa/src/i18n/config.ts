export const locales = ["fr", "en", "ar"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "fr";

/** Cookie mémorisant la langue choisie par le visiteur (lu par `src/proxy.ts`). */
export const LOCALE_COOKIE = "lebassti_locale";

export interface LocaleMeta {
  /** Libellé court affiché dans le sélecteur de langue. */
  label: string;
  /** Nom de la langue dans sa propre écriture. */
  nativeLabel: string;
  dir: "ltr" | "rtl";
  /** Attribut `lang` du document. */
  htmlLang: string;
  /** Locale BCP 47 utilisée par `Intl` (prix, dates). */
  intl: string;
}

export const localeMeta: Record<Locale, LocaleMeta> = {
  fr: { label: "FR", nativeLabel: "Français", dir: "ltr", htmlLang: "fr", intl: "fr-MA" },
  en: { label: "EN", nativeLabel: "English", dir: "ltr", htmlLang: "en", intl: "en-MA" },
  ar: { label: "AR", nativeLabel: "العربية", dir: "rtl", htmlLang: "ar", intl: "ar-MA" },
};

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}
