import { ProductRail } from "@/features/products/components/product-rail";
import type { Dictionary } from "@/i18n/dictionaries/fr";
import type { Paginated } from "@/types/api";
import type { Product } from "@/types/catalog";

/**
 * Meilleures ventes. L'API produits n'expose pas encore de tri par ventes :
 * on réutilise la requête du catalogue (`GET /api/products`, `pageSize: 4`,
 * tri par défaut) — donc, à ce stade, les mêmes pièces que les nouveautés.
 * À remplacer par un tri « ventes » (ou un endpoint dédié) dès que le module
 * products l'exposera ; rien d'autre à changer ici.
 */
export const BEST_SELLERS_QUERY = { pageSize: 4 };

/** Meilleures ventes — rangée produit adossée au module Catalog. */
export function BestSellersSection({
  copy,
  initialData,
}: {
  copy: Dictionary["bestSellers"];
  initialData?: Paginated<Product>;
}) {
  return (
    <ProductRail
      id="best-sellers"
      eyebrow={copy.eyebrow}
      title={copy.title}
      cta={copy.cta}
      loading={copy.loading}
      query={BEST_SELLERS_QUERY}
      initialData={initialData}
    />
  );
}
