import { ProductRail } from "@/features/products/components/product-rail";
import type { Dictionary } from "@/i18n/dictionaries/fr";

/** Les 4 dernières pièces du catalogue : `GET /api/products?sort=newest&pageSize=4`. */
const QUERY = { pageSize: 4, sort: "newest" as const };

/** Nouveautés — rangée produit adossée au module Catalog (états gérés par `ProductRail`). */
export function NewArrivalsSection({ copy }: { copy: Dictionary["newArrivals"] }) {
  return (
    <ProductRail
      id="new-arrivals"
      eyebrow={copy.eyebrow}
      title={copy.title}
      cta={copy.cta}
      loading={copy.loading}
      query={QUERY}
    />
  );
}
