"use client";

import { useCallback } from "react";
import { useResource, type ResourceState } from "@/hooks/use-resource";
import { useI18n } from "@/i18n/provider";
import type { Category } from "@/types/catalog";
import { categoriesService } from "../services/categories.service";

export interface CategoriesResult {
  categories: Category[];
  status: "loading" | "ready" | "unavailable" | "error";
  reload: () => void;
}

/**
 * Liste des catégories de la boutique. Tant que la liste est vide ou le serveur
 * injoignable, retombe sur les familles du dictionnaire pour garder la boutique navigable.
 */
export function useCategories(initialCategories?: Category[]): CategoriesResult {
  const { dict } = useI18n();
  const loader = useCallback((signal: AbortSignal) => categoriesService.list(signal), []);
  const resource = useResource(loader, [], true, initialCategories);

  const fallback: Category[] = dict.shopByCategory.fallback.map((item) => ({
    id: `fallback-${item.slug}`,
    name: item.name,
    slug: item.slug,
    description: null,
    parentId: null,
    isVisible: true,
    position: 0,
  }));

  if (resource.status === "success") {
    const categories = (resource.data ?? []).filter((category) => category.isVisible);
    return {
      categories: categories.length > 0 ? categories : fallback,
      status: "ready",
      reload: resource.reload,
    };
  }
  if (resource.status === "error") {
    return { categories: fallback, status: "ready", reload: resource.reload };
  }
  return { categories: [], status: "loading", reload: resource.reload };
}

/** Catégories complètes (masquées incluses) pour les écrans d'administration. */
export function useAdminCategories(): ResourceState<Category[]> {
  const loader = useCallback((signal: AbortSignal) => categoriesService.listAdmin(signal), []);
  return useResource(loader, []);
}
