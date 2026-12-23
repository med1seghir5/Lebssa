// Catalog — logique métier : articles, recherche & filtres, accès Prisma.
// Upload / suppression des images uniquement via `integrations/cloudinary`.
import { prisma } from "../../config/database";
import { Prisma } from "../../generated/prisma/client";
import {
  destroyProductImage,
  uploadProductImage,
} from "../../integrations/cloudinary";
import { ApiError } from "../../utils/api-response";
import { readThrough } from "../../utils/cache";
import { formatMoney, toMoney } from "../../utils/money";
import { pageArgs, paginate, type Paginated } from "../../utils/pagination";
import { getPrismaErrorCode, mapPrismaError } from "../../utils/prisma-errors";
import { slugify } from "../../utils/slug";
import { isUuid } from "../../utils/validation";
import type { ProductDto } from "./products.types";
import type {
  CreateProductInput,
  ListProductsQuery,
  ProductSort,
  UpdateProductInput,
} from "./products.validation";

const categoryRefSelect = { id: true, name: true, slug: true } as const;
const imageSelect = { id: true, url: true, alt: true, position: true } as const;
const variantSelect = {
  id: true,
  size: true,
  color: true,
  sku: true,
  stock: true,
  isActive: true,
} as const;

const productInclude = {
  category: { select: categoryRefSelect },
  images: { select: imageSelect, orderBy: { position: "asc" } },
  variants: { select: variantSelect, orderBy: [{ size: "asc" }, { color: "asc" }] },
} satisfies Prisma.ProductInclude;

type ProductRecord = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

const ORDER_BY: Record<ProductSort, Prisma.ProductOrderByWithRelationInput[]> = {
  newest: [{ createdAt: "desc" }, { id: "asc" }],
  "price-asc": [{ price: "asc" }, { id: "asc" }],
  "price-desc": [{ price: "desc" }, { id: "asc" }],
  "name-asc": [{ name: "asc" }, { id: "asc" }],
};

function toProductDto(product: ProductRecord): ProductDto {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    price: formatMoney(product.price),
    status: product.status,
    category: product.category,
    images: product.images,
    variants: product.variants,
    createdAt: product.createdAt.toISOString(),
  };
}

/**
 * Nom de la contrainte unique violée (P2002) : Prisma 7 + adapter-pg l'expose
 * sous `meta.driverAdapterError.cause.constraint.index` ; on tolère aussi `meta.target`.
 */
function uniqueTargetText(error: unknown): string {
  const meta = (error as { meta?: Record<string, unknown> }).meta;
  if (!meta) return "";

  const parts: string[] = [];
  if (Array.isArray(meta.target)) {
    parts.push(...meta.target.map(String));
  } else if (typeof meta.target === "string") {
    parts.push(meta.target);
  }

  const cause = (
    meta.driverAdapterError as
      | { cause?: { constraint?: unknown; originalMessage?: unknown } }
      | undefined
  )?.cause;
  if (cause) {
    const constraint = cause.constraint;
    if (typeof constraint === "string") {
      parts.push(constraint);
    } else if (constraint && typeof constraint === "object" && "index" in constraint) {
      parts.push(String((constraint as { index?: unknown }).index ?? ""));
    }
    if (typeof cause.originalMessage === "string") {
      parts.push(cause.originalMessage);
    }
  }

  return parts.join(" ");
}

/** Traduit les contraintes uniques (slug, SKU, variante) en conflits métier explicites. */
function mapProductError(error: unknown): unknown {
  if (getPrismaErrorCode(error) === "P2002") {
    const target = uniqueTargetText(error);
    if (target.includes("sku")) {
      return ApiError.conflict("PRODUCT_SKU_TAKEN", "A variant with this SKU already exists");
    }
    if (target.includes("slug")) {
      return ApiError.conflict("PRODUCT_SLUG_TAKEN", "A product with this slug already exists");
    }
    return ApiError.conflict(
      "VARIANT_EXISTS",
      "A variant with this size and color already exists",
    );
  }
  return mapPrismaError(error, { notFoundResource: "Product" });
}

async function assertCategoryExists(categoryId: string): Promise<void> {
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    select: { id: true },
  });
  if (!category) {
    throw ApiError.badRequest("CATEGORY_NOT_FOUND", "Category not found");
  }
}

function resolveSlug(input: { name: string; slug?: string }): string {
  const slug = input.slug ?? slugify(input.name);
  if (!slug) {
    throw ApiError.badRequest("INVALID_SLUG", "A slug is required");
  }
  return slug;
}

async function findProductForAdmin(id: string): Promise<ProductDto> {
  const product = await prisma.product.findUnique({ where: { id }, include: productInclude });
  if (!product) {
    throw ApiError.notFound("PRODUCT_NOT_FOUND", "Product not found");
  }
  return toProductDto(product);
}

export interface ProductReadOptions {
  /** Admin authentifié : liste tout statut (selon `query.status`) et lit les brouillons. */
  includeUnpublished?: boolean;
}

/** Catalogue public : articles PUBLISHED uniquement ; Admin : filtre `status` honoré. */
export async function listProducts(
  query: ListProductsQuery,
  options: ProductReadOptions = {},
): Promise<Paginated<ProductDto>> {
  const load = async (): Promise<Paginated<ProductDto>> => {
    const where: Prisma.ProductWhereInput = {};
    if (!options.includeUnpublished) {
      where.status = "PUBLISHED";
    } else if (query.status && query.status !== "all") {
      where.status = query.status;
    }

    if (query.category) {
      where.category = isUuid(query.category)
        ? { id: query.category }
        : { slug: query.category };
    }
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: "insensitive" } },
        { description: { contains: query.search, mode: "insensitive" } },
      ];
    }

    const { skip, take } = pageArgs(query);
    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: productInclude,
        orderBy: ORDER_BY[query.sort],
        skip,
        take,
      }),
      prisma.product.count({ where }),
    ]);

    return paginate(products.map(toProductDto), total, query);
  };

  // Cache Redis 30 s pour les lectures publiques ; Admin : lecture directe.
  // shortcut: pas d'invalidation à l'écriture — un changement Admin devient public après la TTL.
  return options.includeUnpublished
    ? load()
    : readThrough("catalog", "products-list", query, 30, load);
}

/** Fiche article publique par UUID ou slug (PUBLISHED seulement, tout statut pour un Admin). */
export async function getProduct(
  idOrSlug: string,
  options: ProductReadOptions = {},
): Promise<ProductDto> {
  const load = async (): Promise<ProductDto> => {
    const product = await prisma.product.findFirst({
      where: {
        ...(options.includeUnpublished ? {} : { status: "PUBLISHED" }),
        ...(isUuid(idOrSlug) ? { id: idOrSlug } : { slug: idOrSlug }),
      },
      include: productInclude,
    });

    if (!product) {
      throw ApiError.notFound("PRODUCT_NOT_FOUND", "Product not found");
    }
    return toProductDto(product);
  };

  // shortcut: pas d'invalidation à l'écriture — un changement Admin devient public après la TTL.
  return options.includeUnpublished
    ? load()
    : readThrough("catalog", "products-get", idOrSlug, 30, load);
}

export async function createProduct(input: CreateProductInput): Promise<ProductDto> {
  const slug = resolveSlug(input);
  await assertCategoryExists(input.categoryId);

  try {
    const product = await prisma.product.create({
      data: {
        name: input.name,
        slug,
        description: input.description ?? null,
        price: toMoney(input.price),
        categoryId: input.categoryId,
        status: input.status ?? "DRAFT",
        variants: input.variants?.length
          ? {
              create: input.variants.map((variant) => ({
                size: variant.size,
                color: variant.color,
                sku: variant.sku ?? null,
                stock: variant.stock ?? 0,
                isActive: variant.isActive ?? true,
              })),
            }
          : undefined,
      },
      include: productInclude,
    });
    return toProductDto(product);
  } catch (error) {
    throw mapProductError(error);
  }
}

export async function updateProduct(id: string, input: UpdateProductInput): Promise<ProductDto> {
  if (input.categoryId !== undefined) {
    await assertCategoryExists(input.categoryId);
  }

  try {
    const product = await prisma.product.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.price !== undefined ? { price: toMoney(input.price) } : {}),
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
      include: productInclude,
    });
    return toProductDto(product);
  } catch (error) {
    throw mapProductError(error);
  }
}

/** Supprime l'article et ses images Cloudinary (les lignes partent en cascade). */
export async function deleteProduct(id: string): Promise<void> {
  const product = await prisma.product.findUnique({
    where: { id },
    select: { images: { select: { cloudinaryPublicId: true } } },
  });
  if (!product) {
    throw ApiError.notFound("PRODUCT_NOT_FOUND", "Product not found");
  }

  await prisma.product.delete({ where: { id } });
  await Promise.allSettled(product.images.map((image) => destroyProductImage(image.cloudinaryPublicId)));
}

/** Envoie les images sur Cloudinary puis enregistre les lignes `ProductImage`. */
export async function addProductImages(
  productId: string,
  files: readonly { buffer: Buffer; mimetype: string }[],
): Promise<ProductDto> {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { images: { orderBy: { position: "desc" }, take: 1, select: { position: true } } },
  });
  if (!product) {
    throw ApiError.notFound("PRODUCT_NOT_FOUND", "Product not found");
  }

  const uploaded: { publicId: string; url: string }[] = [];
  try {
    for (const file of files) {
      uploaded.push(await uploadProductImage(file));
    }
  } catch {
    await Promise.allSettled(uploaded.map((image) => destroyProductImage(image.publicId)));
    throw ApiError.serviceUnavailable("IMAGE_UPLOAD_FAILED", "Image upload failed");
  }

  const firstPosition = (product.images[0]?.position ?? -1) + 1;
  try {
    await prisma.$transaction(
      uploaded.map((image, index) =>
        prisma.productImage.create({
          data: {
            productId,
            url: image.url,
            cloudinaryPublicId: image.publicId,
            alt: null,
            position: firstPosition + index,
          },
        }),
      ),
    );
  } catch (error) {
    await Promise.allSettled(uploaded.map((image) => destroyProductImage(image.publicId)));
    throw error;
  }

  return findProductForAdmin(productId);
}

/** Retire une image de l'article (base d'abord, puis Cloudinary). */
export async function deleteProductImage(productId: string, imageId: string): Promise<ProductDto> {
  const image = await prisma.productImage.findFirst({
    where: { id: imageId, productId },
    select: { id: true, cloudinaryPublicId: true },
  });
  if (!image) {
    throw ApiError.notFound("IMAGE_NOT_FOUND", "Image not found");
  }

  await prisma.productImage.delete({ where: { id: image.id } });
  await Promise.allSettled([destroyProductImage(image.cloudinaryPublicId)]);

  return findProductForAdmin(productId);
}
