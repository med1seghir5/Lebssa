// Catalog — schémas Zod du module categories (création / modification).
import { z } from "zod";
import { boolQuerySchema, emptyToUndefined, slugSchema } from "../../utils/validation";

/** `?includeHidden=true` : honoré pour un Admin connecté seulement. */
export const listCategoriesQuerySchema = z.object({
  includeHidden: emptyToUndefined(boolQuerySchema),
});
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;

const nameSchema = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(100, "Name must be at most 100 characters");

const descriptionSchema = z
  .string()
  .trim()
  .max(1000, "Description must be at most 1000 characters")
  .nullable();

const positionSchema = z.number().int().min(0).max(10_000);

export const createCategorySchema = z.strictObject({
  name: nameSchema,
  slug: slugSchema.optional(),
  description: descriptionSchema.optional(),
  parentId: z.uuid().nullable().optional(),
  isVisible: z.boolean().optional(),
  position: positionSchema.optional(),
});

export const updateCategorySchema = z
  .strictObject({
    name: nameSchema.optional(),
    slug: slugSchema.optional(),
    description: descriptionSchema.optional(),
    parentId: z.uuid().nullable().optional(),
    isVisible: z.boolean().optional(),
    position: positionSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, "At least one field is required");

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
