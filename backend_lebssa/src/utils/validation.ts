// Briques Zod transverses (slug, identifiants, montants, filtres de query, format des erreurs).
import { z } from "zod";
import { isMoneyString } from "./money";
import { isValidSlug } from "./slug";

export const slugSchema = z
  .string()
  .trim()
  .refine(isValidSlug, "Invalid slug");

/** Paramètre d'URL `:id` (UUID). */
export const idParamSchema = z.object({ id: z.uuid() });
export type IdParam = z.infer<typeof idParamSchema>;

/** Paramètre d'URL `:slug`. */
export const slugParamSchema = z.object({ slug: slugSchema });
export type SlugParam = z.infer<typeof slugParamSchema>;

/** Paramètre d'URL acceptant un UUID ou un slug (fiches article, catégorie). */
export const idOrSlugSchema = z
  .string()
  .trim()
  .min(1, "Identifier is required")
  .max(120, "Identifier is too long")
  .refine(
    (value) => z.uuid().safeParse(value).success || isValidSlug(value),
    "Identifier must be a UUID or a valid slug",
  );

export const idOrSlugParamSchema = z.object({ id: idOrSlugSchema });
export type IdOrSlugParam = z.infer<typeof idOrSlugParamSchema>;

/** Vrai si la chaîne est un UUID (permet de choisir le filtre id ou slug). */
export function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

export const boolQuerySchema = z
  .enum(["true", "false"])
  .transform((value) => value === "true");

export const sortOrderSchema = z.enum(["asc", "desc"]);
export type SortOrder = z.infer<typeof sortOrderSchema>;

/** Montant monétaire saisi en chaîne décimale (`"199.90"`) — jamais un flottant JSON. */
export const moneySchema = z
  .string()
  .trim()
  .refine(isMoneyString, "Invalid amount");

/**
 * Enveloppe un schéma de query optionnel en traitant une valeur vide (`""` ou
 * espaces) comme absente — pratique pour les filtres (`?search=`, `?color=`).
 */
export function emptyToUndefined<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    schema.optional(),
  );
}

/** Texte de recherche libre : trim, 100 caractères max, vide → absent. */
export const searchQuerySchema = emptyToUndefined(
  z.string().trim().max(100, "Search query must be at most 100 characters"),
);

/** Détail d'erreur de validation exposé au client (`VALIDATION_ERROR.details`). */
export interface ValidationIssue {
  path: string;
  message: string;
}

/**
 * Convertit les issues Zod en détails stables `[{ path, message }]`.
 * Utilisé par le middleware `validate` et par le gestionnaire d'erreurs
 * pour garantir des réponses identiques quelle que soit la source du ZodError.
 */
export function formatZodIssues(error: z.ZodError): ValidationIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
}
