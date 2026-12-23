import { z } from "zod";
import type { InventoryItem, InventoryPage } from "@/types/admin";

const inventoryItemSchema = z.object({
  variantId: z.string().catch(""),
  productId: z.string().catch(""),
  productName: z.string().catch(""),
  productSlug: z.string().catch(""),
  size: z.string().catch(""),
  color: z.string().catch(""),
  sku: z.string().nullable().catch(null),
  stock: z.number().catch(0),
  isActive: z.boolean().catch(false),
  inStock: z.boolean().catch(false),
});

const inventoryPageSchema = z.object({
  items: z.array(inventoryItemSchema).catch([]),
  total: z.number().catch(0),
  page: z.number().catch(1),
  pageSize: z.number().catch(20),
  totalPages: z.number().catch(1),
});

/** `GET /api/inventory` : page paginée (`items`, `total`, `page`, `pageSize`, `totalPages`). */
export function parseInventoryPage(payload: unknown): InventoryPage {
  const parsed = inventoryPageSchema.safeParse(payload);
  if (parsed.success) {
    return parsed.data;
  }
  return { items: [], total: 0, page: 1, pageSize: 20, totalPages: 1 };
}

/** `PATCH /api/inventory/:productId` : variantes mises à jour de l'article. */
export function parseInventoryItems(payload: unknown): InventoryItem[] {
  const parsed = z.array(inventoryItemSchema).safeParse(payload);
  return parsed.success ? parsed.data : [];
}
