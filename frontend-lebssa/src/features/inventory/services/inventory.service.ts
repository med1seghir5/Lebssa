import { apiRequest } from "@/lib/api-client";
import type { InventoryItem, InventoryPage } from "@/types/admin";
import { parseInventoryItems, parseInventoryPage } from "../schemas/inventory.schema";

export interface InventoryListQuery {
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface InventoryStockUpdate {
  variantId: string;
  stock: number;
}

/** Inventory — quantités disponibles et ruptures (`GET/PATCH /api/inventory`, Admin). */
export const inventoryService = {
  async list(query: InventoryListQuery = {}, signal?: AbortSignal): Promise<InventoryPage> {
    const params = new URLSearchParams();
    if (query.search) params.set("search", query.search);
    if (query.page) params.set("page", String(query.page));
    if (query.pageSize) params.set("pageSize", String(query.pageSize));
    const suffix = params.toString();
    const payload = await apiRequest<unknown>(`/inventory${suffix ? `?${suffix}` : ""}`, {
      signal,
    });
    return parseInventoryPage(payload);
  },

  async update(productId: string, variants: InventoryStockUpdate[]): Promise<InventoryItem[]> {
    const payload = await apiRequest<unknown>(`/inventory/${encodeURIComponent(productId)}`, {
      method: "PATCH",
      body: { variants },
    });
    return parseInventoryItems(payload);
  },
};
