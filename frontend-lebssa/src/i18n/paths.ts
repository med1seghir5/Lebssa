import type { Locale } from "./config";

/**
 * Préfixe un chemin interne par la langue (`/products` → `/fr/products`).
 * Module neutre (ni client ni serveur) : utilisable des deux côtés.
 */
export function localePath(locale: Locale, href: string): string {
  if (!href.startsWith("/")) {
    return href;
  }
  if (href === "/") {
    return `/${locale}`;
  }
  return `/${locale}${href}`;
}
