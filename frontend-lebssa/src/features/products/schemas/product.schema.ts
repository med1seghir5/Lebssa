import { z } from "zod";
import type { Paginated } from "@/types/api";
import type { Product } from "@/types/catalog";

const money = z
  .union([z.string(), z.number()])
  .transform((value) => (typeof value === "number" ? value.toFixed(2) : value));

const imageSchema = z.object({
  id: z.string(),
  url: z.string(),
  alt: z.string().nullable().optional(),
  position: z.number().optional(),
});

const variantSchema = z.object({
  id: z.string(),
  size: z.string(),
  color: z.string(),
  sku: z.string().nullable().optional(),
  stock: z.number().default(0),
  isActive: z.boolean().default(true),
});

const categoryRefSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
});

const productSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable().optional(),
  price: money,
  status: z.string().optional(),
  category: categoryRefSchema.nullable().optional(),
  images: z.array(imageSchema).default([]),
  variants: z.array(variantSchema).default([]),
  createdAt: z.string().optional(),
});

const productListSchema = z.union([
  z.array(productSchema),
  z.object({
    items: z.array(productSchema),
    total: z.number().optional(),
    page: z.number().optional(),
    pageSize: z.number().optional(),
    totalPages: z.number().optional(),
  }),
]);

type RawProduct = z.infer<typeof productSchema>;

function toProduct(raw: RawProduct): Product {
  return {
    id: raw.id,
    name: raw.name,
    slug: raw.slug,
    description: raw.description ?? null,
    price: raw.price,
    status: raw.status === "DRAFT" || raw.status === "ARCHIVED" ? raw.status : "PUBLISHED",
    category: raw.category ?? null,
    images: raw.images
      .map((image, index) => ({
        id: image.id,
        url: image.url,
        alt: image.alt ?? null,
        position: image.position ?? index,
      }))
      .sort((a, b) => a.position - b.position),
    variants: raw.variants.map((variant) => ({
      id: variant.id,
      size: variant.size,
      color: variant.color,
      sku: variant.sku ?? null,
      stock: variant.stock,
      isActive: variant.isActive,
    })),
    createdAt: raw.createdAt ?? "",
  };
}

/** Normalise `GET /api/products` (tableau simple ou enveloppe paginée du backend). */
export function parseProductList(payload: unknown): Paginated<Product> {
  const parsed = productListSchema.parse(payload);

  if (Array.isArray(parsed)) {
    const items = parsed.map(toProduct);
    const pageSize = Math.max(items.length, 1);
    return { items, total: items.length, page: 1, pageSize, totalPages: 1 };
  }

  const items = parsed.items.map(toProduct);
  const pageSize = parsed.pageSize ?? Math.max(items.length, 1);
  const total = parsed.total ?? items.length;
  return {
    items,
    total,
    page: parsed.page ?? 1,
    pageSize,
    totalPages: parsed.totalPages ?? Math.max(1, Math.ceil(total / Math.max(pageSize, 1))),
  };
}

/** Normalise `GET /api/products/:id` (produit seul ou `{ product }`). */
export function parseProduct(payload: unknown): Product {
  const source =
    payload && typeof payload === "object" && "product" in payload
      ? (payload as { product: unknown }).product
      : payload;

  return toProduct(productSchema.parse(source));
}

export interface AdminProductMessages {
  required: string;
  invalid: string;
  tooLong: string;
}

/** Formulaire article (Admin) — miroir des contraintes de `createProductSchema` backend. */
export function createAdminProductSchema(messages: AdminProductMessages) {
  const variantSchema = z.object({
    size: z.string().trim().min(1, messages.required).max(50, messages.tooLong),
    color: z.string().trim().min(1, messages.required).max(50, messages.tooLong),
    sku: z.string().trim().max(64, messages.tooLong),
    stock: z.string().trim().regex(/^\d{1,7}$/, messages.invalid),
  });

  return z.object({
    name: z.string().trim().min(1, messages.required).max(200, messages.tooLong),
    slug: z
      .string()
      .trim()
      .max(120, messages.tooLong)
      .refine((value) => value === "" || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value), messages.invalid),
    description: z.string().trim().max(5000, messages.tooLong),
    price: z.string().trim().regex(/^\d{1,8}(\.\d{1,2})?$/, messages.invalid),
    categoryId: z.string().min(1, messages.required),
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
    variants: z.array(variantSchema).max(200),
  });
}

export type AdminProductFormValues = z.infer<ReturnType<typeof createAdminProductSchema>>;
