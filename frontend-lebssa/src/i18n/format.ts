import { localeMeta, type Locale } from "./config";

/** Formate un montant en DZD pour la langue active (« 1 290 DZD », « DZD 1,290 »). */
export function formatPrice(value: string | number, locale: Locale): string {
  const amount = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(amount)) {
    return "—";
  }

  const hasFraction = !Number.isInteger(amount);

  return new Intl.NumberFormat(localeMeta[locale].intl, {
    style: "currency",
    currency: "DZD",
    currencyDisplay: "code",
    numberingSystem: "latn",
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Formate une date ISO pour la langue active. */
export function formatDate(
  value: string | Date,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" },
): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(localeMeta[locale].intl, {
    numberingSystem: "latn",
    calendar: "gregory",
    ...options,
  }).format(date);
}

/** Formate une date et une heure (historique de commande). */
export function formatDateTime(value: string | Date, locale: Locale): string {
  return formatDate(value, locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
