// Catalog — schémas Zod du module products (création / modification, filtres de recherche).
import { z } from "zod";
import { paginationQuerySchema } from "../../utils/pagination";
import {
  emptyToUndefined,
  moneySchema,
  searchQuerySchema,
  slugSchema,
} from "../../utils/validation";

export const PRODUCT_SORTS = ["newest", "price-asc", "price-desc", "name-asc"] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export const productStatusSchema = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);

const nameSchema = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(200, "Name must be at most 200 characters");

const descriptionSchema = z
  .string()
  .trim()
  .max(5000, "Description must be at most 5000 characters")
  .nullable();

const variantSchema = z.strictObject({
  size: z.string().trim().min(1, "Size is required").max(50, "Size must be at most 50 characters"),
  color: z.string().trim().min(1, "Color is required").max(50, "Color must be at most 50 characters"),
  sku: z.string().trim().min(1).max(64).nullable().optional(),
  stock: z.number().int().min(0).max(1_000_000).optional(),
  isActive: z.boolean().optional(),
});

export const listProductsQuerySchema = paginationQuerySchema.extend({
  search: searchQuerySchema,
  category: emptyToUndefined(z.string().trim().max(120)),
  /** Filtre de statut honoré pour un Admin seulement (le public ne voit que PUBLISHED). */
  status: emptyToUndefined(z.enum(["DRAFT", "PUBLISHED", "ARCHIVED", "all"])),
  sort: z.enum(PRODUCT_SORTS).default("newest"),
});

export const createProductSchema = z.strictObject({
  name: nameSchema,
  slug: slugSchema.optional(),
  description: descriptionSchema.optional(),
  price: moneySchema,
  categoryId: z.uuid(),
  status: productStatusSchema.optional(),
  variants: z.array(variantSchema).max(200).optional(),
});

export const updateProductSchema = z
  .strictObject({
    name: nameSchema.optional(),
    slug: slugSchema.optional(),
    description: descriptionSchema.optional(),
    price: moneySchema.optional(),
    categoryId: z.uuid().optional(),
    status: productStatusSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, "At least one field is required");

export const productImageParamSchema = z.object({ id: z.uuid(), imageId: z.uuid() });
export type ProductImageParam = z.infer<typeof productImageParamSchema>;

export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
