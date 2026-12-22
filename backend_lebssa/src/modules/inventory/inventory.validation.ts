// Inventory — schémas Zod du module inventory.
import { z } from "zod";
import { paginationQuerySchema } from "../../utils/pagination";
import { searchQuerySchema } from "../../utils/validation";

export const listInventoryQuerySchema = paginationQuerySchema.extend({
  search: searchQuerySchema,
});

export const productInventoryParamSchema = z.object({ productId: z.uuid() });

export const updateInventorySchema = z.strictObject({
  variants: z
    .array(
      z.strictObject({
        variantId: z.uuid(),
        stock: z.number().int().min(0).max(1_000_000),
      }),
    )
    .min(1, "At least one variant is required")
    .max(500),
});

export type ListInventoryQuery = z.infer<typeof listInventoryQuerySchema>;
export type ProductInventoryParam = z.infer<typeof productInventoryParamSchema>;
export type UpdateInventoryInput = z.infer<typeof updateInventorySchema>;
