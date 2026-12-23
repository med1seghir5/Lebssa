"use client";

import { useCallback } from "react";
import { useResource, type ResourceState } from "@/hooks/use-resource";
import type { InventoryPage } from "@/types/admin";
import { inventoryService, type InventoryListQuery } from "../services/inventory.service";

/** Stock paginé (Admin) : recherche par nom d'article et pagination. */
export function useInventoryList(
  query: InventoryListQuery,
  enabled = true,
): ResourceState<InventoryPage> {
  const { search, page, pageSize } = query;
  const loader = useCallback(
    (signal: AbortSignal) => inventoryService.list({ search, page, pageSize }, signal),
    [search, page, pageSize],
  );
  return useResource(loader, [search, page, pageSize], enabled);
}
