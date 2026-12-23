/**
 * Configuration publique du frontend (aucun secret ici).
 * Toute variable `NEXT_PUBLIC_*` est exposée au navigateur par construction.
 */
export const siteConfig = {
  name: "Lebssa",
  /** Base du Backend API (Express, préfixe `/api` géré par `lib/api-client.ts`). */
  apiUrl: (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/+$/, ""),
  currency: "DZD",
  /** Délai de livraison annoncé dans l'e-mail de confirmation (règle métier). */
  deliveryDays: 2,
} as const;
