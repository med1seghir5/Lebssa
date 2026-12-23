// Catalog — logique métier : gestion des catégories, accès Prisma.
import { prisma } from "../../config/database";
import { ApiError } from "../../utils/api-response";
import { readThrough } from "../../utils/cache";
import { mapPrismaError } from "../../utils/prisma-errors";
import { slugify } from "../../utils/slug";
import { isUuid } from "../../utils/validation";
import type { CategoryDto } from "./categories.types";
import type { CreateCategoryInput, UpdateCategoryInput } from "./categories.validation";

const categorySelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  parentId: true,
  isVisible: true,
  position: true,
} as const;

const categoryOrder = [{ position: "asc" as const }, { name: "asc" as const }];

const MAX_PARENT_DEPTH = 100;

function mapCategoryError(error: unknown): unknown {
  return mapPrismaError(error, {
    conflictCode: "CATEGORY_SLUG_TAKEN",
    conflictMessage: "A category with this slug already exists",
    notFoundResource: "Category",
  });
}

function resolveSlug(input: CreateCategoryInput): string {
  const slug = input.slug ?? slugify(input.name);
  if (!slug) {
    throw ApiError.badRequest("INVALID_SLUG", "A slug is required");
  }
  return slug;
}

/** Vérifie que le parent existe et que le déplacement ne crée pas de cycle. */
async function assertValidParent(categoryId: string | null, parentId: string | null | undefined): Promise<void> {
  if (parentId === undefined || parentId === null) {
    return;
  }

  let current: string | null = parentId;
  for (let depth = 0; current !== null && depth < MAX_PARENT_DEPTH; depth += 1) {
    if (current === categoryId) {
      throw ApiError.badRequest("CATEGORY_CYCLE", "A category cannot be moved under its own descendant");
    }
    const parent: { parentId: string | null } | null = await prisma.category.findUnique({
      where: { id: current },
      select: { parentId: true },
    });
    if (!parent) {
      throw ApiError.badRequest("PARENT_NOT_FOUND", "Parent category not found");
    }
    current = parent.parentId;
  }
}

export interface CategoryReadOptions {
  /** Admin authentifié : inclut les catégories masquées. */
  includeHidden?: boolean;
}

/** Catégories triées pour le storefront (position puis nom) ; visibles seules par défaut. */
export async function listCategories(
  options: CategoryReadOptions = {},
): Promise<CategoryDto[]> {
  const load = (): Promise<CategoryDto[]> =>
    prisma.category.findMany({
      where: options.includeHidden ? undefined : { isVisible: true },
      select: categorySelect,
      orderBy: categoryOrder,
    });

  // Cache Redis 60 s pour la lecture publique ; Admin : lecture directe.
  // shortcut: pas d'invalidation à l'écriture — un changement Admin devient public après la TTL.
  return options.includeHidden ? load() : readThrough("catalog", "categories-list", {}, 60, load);
}

export async function getCategory(
  idOrSlug: string,
  options: CategoryReadOptions = {},
): Promise<CategoryDto> {
  const load = async (): Promise<CategoryDto> => {
    const category = await prisma.category.findFirst({
      where: {
        ...(options.includeHidden ? {} : { isVisible: true }),
        ...(isUuid(idOrSlug) ? { id: idOrSlug } : { slug: idOrSlug }),
      },
      select: categorySelect,
    });

    if (!category) {
      throw ApiError.notFound("CATEGORY_NOT_FOUND", "Category not found");
    }
    return category;
  };

  // shortcut: pas d'invalidation à l'écriture — un changement Admin devient public après la TTL.
  return options.includeHidden
    ? load()
    : readThrough("catalog", "categories-get", idOrSlug, 60, load);
}

export async function createCategory(input: CreateCategoryInput): Promise<CategoryDto> {
  await assertValidParent(null, input.parentId);

  try {
    return await prisma.category.create({
      data: {
        name: input.name,
        slug: resolveSlug(input),
        description: input.description ?? null,
        parentId: input.parentId ?? null,
        isVisible: input.isVisible ?? true,
        position: input.position ?? 0,
      },
      select: categorySelect,
    });
  } catch (error) {
    throw mapCategoryError(error);
  }
}

export async function updateCategory(id: string, input: UpdateCategoryInput): Promise<CategoryDto> {
  if (input.parentId !== undefined) {
    if (input.parentId === id) {
      throw ApiError.badRequest("CATEGORY_CYCLE", "A category cannot be moved under itself");
    }
    await assertValidParent(id, input.parentId);
  }

  try {
    return await prisma.category.update({
      where: { id },
      data: input,
      select: categorySelect,
    });
  } catch (error) {
    throw mapCategoryError(error);
  }
}

export async function deleteCategory(id: string): Promise<void> {
  try {
    await prisma.category.delete({ where: { id } });
  } catch (error) {
    throw mapCategoryError(error);
  }
}
