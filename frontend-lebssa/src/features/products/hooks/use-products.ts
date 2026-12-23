"use client";

import { useCallback } from "react";
import { useResource, type ResourceState } from "@/hooks/use-resource";
import type { Paginated } from "@/types/api";
import type {
  AdminProductListQuery,
  Product,
  ProductListQuery,
} from "@/types/catalog";
import { productsService } from "../services/products.service";

/** Liste paginée d'articles ; la clé sérialisée des paramètres pilote le rechargement. */
export function useProductList(
  query: ProductListQuery,
  enabled = true,
): ResourceState<Paginated<Product>> {
  const key = JSON.stringify(query);
  const loader = useCallback(
    (signal: AbortSignal) => productsService.list(JSON.parse(key) as ProductListQuery, signal),
    [key],
  );
  return useResource(loader, [key], enabled);
}

/** Liste paginée Admin (tous statuts selon `status`). */
export function useAdminProductList(
  query: AdminProductListQuery,
): ResourceState<Paginated<Product>> {
  const key = JSON.stringify(query);
  const loader = useCallback(
    (signal: AbortSignal) =>
      productsService.listAdmin(JSON.parse(key) as AdminProductListQuery, signal),
    [key],
  );
  return useResource(loader, [key]);
}

/** Fiche article par slug (ou identifiant). */
export function useProduct(
  slugOrId: string,
  enabled = slugOrId.length > 0,
  initialData?: Product,
): ResourceState<Product> {
  const loader = useCallback(
    (signal: AbortSignal) => productsService.get(slugOrId, signal),
    [slugOrId],
  );
  return useResource(loader, [slugOrId], enabled, initialData);
}
