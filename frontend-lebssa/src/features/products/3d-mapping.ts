import type { GarmentModelKey } from "@/components/three/model-config";
import type { Product } from "@/types/catalog";

/**
 * Association article → vêtement 3D disponible (modèles CC0 + doudoune procédurale,
 * `public/models/CREDITS.md`). Un slug d'article précis est prioritaire ; à défaut on
 * associe par catégorie. Sans correspondance, la fiche n'affiche que la galerie photo.
 */
const MODEL_BY_PRODUCT_SLUG: Record<string, GarmentModelKey> = {};

const MODEL_BY_CATEGORY_SLUG: Record<string, GarmentModelKey> = {
  hoodies: "hoodie",
  sweats: "hoodie",
  vestes: "puffer",
  doudounes: "puffer",
  "vestes-doudounes": "puffer",
  "vestes-en-jean": "jacket",
  "t-shirts": "tshirt",
  tshirts: "tshirt",
  tees: "tshirt",
  shorts: "shorts",
  casquettes: "cap",
  caps: "cap",
  chaussures: "sneaker",
  sneakers: "sneaker",
};

export function resolveProductModel(product: Product): GarmentModelKey | null {
  const bySlug = MODEL_BY_PRODUCT_SLUG[product.slug];
  if (bySlug) {
    return bySlug;
  }
  const categorySlug = product.category?.slug;
  return categorySlug ? (MODEL_BY_CATEGORY_SLUG[categorySlug] ?? null) : null;
}
