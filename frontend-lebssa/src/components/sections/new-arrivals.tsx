import { ProductRail } from "@/features/products/components/product-rail";
import type { Dictionary } from "@/i18n/dictionaries/fr";
import type { Paginated } from "@/types/api";
import type { Product } from "@/types/catalog";

/** Les 4 dernières pièces du catalogue : `GET /api/products?sort=newest&pageSize=4`. */
export const NEW_ARRIVALS_QUERY = { pageSize: 4, sort: "newest" as const };

/** Nouveautés — rangée produit adossée au module Catalog (états gérés par `ProductRail`). */
export function NewArrivalsSection({
  copy,
  initialData,
}: {
  copy: Dictionary["newArrivals"];
  initialData?: Paginated<Product>;
}) {
  return (
    <ProductRail
      id="new-arrivals"
      eyebrow={copy.eyebrow}
      title={copy.title}
      cta={copy.cta}
      loading={copy.loading}
      query={NEW_ARRIVALS_QUERY}
      initialData={initialData}
    />
  );
}
