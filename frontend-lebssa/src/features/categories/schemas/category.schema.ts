import { z } from "zod";
import type { Category } from "@/types/catalog";

const categorySchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable().optional(),
  parentId: z.string().nullable().optional(),
  isVisible: z.boolean().optional(),
  position: z.number().optional(),
});

const categoryListSchema = z.union([
  z.array(categorySchema),
  z.object({ items: z.array(categorySchema) }),
]);

type RawCategory = z.infer<typeof categorySchema>;

function toCategory(item: RawCategory): Category {
  return {
    id: item.id,
    name: item.name,
    slug: item.slug,
    description: item.description ?? null,
    parentId: item.parentId ?? null,
    isVisible: item.isVisible ?? true,
    position: item.position ?? 0,
  };
}

/** Normalise la réponse de `GET /api/categories` (tableau simple ou enveloppe paginée). */
export function parseCategoryList(payload: unknown): Category[] {
  const parsed = categoryListSchema.parse(payload);
  const items = Array.isArray(parsed) ? parsed : parsed.items;
  return items.map(toCategory);
}

/** Normalise la réponse d'une catégorie seule (création / modification). */
export function parseCategory(payload: unknown): Category {
  const source =
    payload && typeof payload === "object" && "category" in payload
      ? (payload as { category: unknown }).category
      : payload;
  return toCategory(categorySchema.parse(source));
}

export interface AdminCategoryMessages {
  required: string;
  invalid: string;
  tooLong: string;
}

/** Formulaire catégorie (Admin) — miroir des contraintes de `createCategorySchema` backend. */
export function createAdminCategorySchema(messages: AdminCategoryMessages) {
  return z.object({
    name: z.string().trim().min(1, messages.required).max(100, messages.tooLong),
    slug: z
      .string()
      .trim()
      .max(120, messages.tooLong)
      .refine((value) => value === "" || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value), messages.invalid),
    description: z.string().trim().max(1000, messages.tooLong),
    parentId: z.string(),
    position: z.string().trim().regex(/^\d{1,5}$/, messages.invalid),
    isVisible: z.boolean(),
  });
}

export type AdminCategoryFormValues = z.infer<ReturnType<typeof createAdminCategorySchema>>;
