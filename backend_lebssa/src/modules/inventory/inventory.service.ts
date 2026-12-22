// Inventory — logique métier : quantités disponibles, ruptures, décrément à la commande.
// Seul module à modifier le stock.
import { prisma, type DbClient } from "../../config/database";
import { InsufficientStockError } from "../../errors/domain-errors";
import { Prisma } from "../../generated/prisma/client";
import { ApiError } from "../../utils/api-response";
import { pageArgs, paginate, type Paginated } from "../../utils/pagination";
import type { InventoryItemDto, StockLine } from "./inventory.types";
import type { ListInventoryQuery, UpdateInventoryInput } from "./inventory.validation";

const variantInclude = {
  product: { select: { id: true, name: true, slug: true } },
} as const;

type VariantRecord = Prisma.ProductVariantGetPayload<{ include: typeof variantInclude }>;

const variantOrder = [
  { product: { name: "asc" } },
  { size: "asc" },
  { color: "asc" },
] satisfies Prisma.ProductVariantOrderByWithRelationInput[];

function toInventoryItem(variant: VariantRecord): InventoryItemDto {
  return {
    variantId: variant.id,
    productId: variant.product.id,
    productName: variant.product.name,
    productSlug: variant.product.slug,
    size: variant.size,
    color: variant.color,
    sku: variant.sku,
    stock: variant.stock,
    isActive: variant.isActive,
    inStock: variant.isActive && variant.stock > 0,
  };
}

/** Variantes en stock, recherche par nom d'article, pagination. */
export async function listInventory(
  query: ListInventoryQuery,
): Promise<Paginated<InventoryItemDto>> {
  const where: Prisma.ProductVariantWhereInput = query.search
    ? { product: { name: { contains: query.search, mode: "insensitive" } } }
    : {};
  const { skip, take } = pageArgs(query);

  const [variants, total] = await prisma.$transaction([
    prisma.productVariant.findMany({
      where,
      include: variantInclude,
      orderBy: variantOrder,
      skip,
      take,
    }),
    prisma.productVariant.count({ where }),
  ]);

  return paginate(variants.map(toInventoryItem), total, query);
}

/** Met à jour les quantités des variantes d'un article (Admin — inventory:manage). */
export async function updateInventory(
  productId: string,
  input: UpdateInventoryInput,
): Promise<InventoryItemDto[]> {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true },
  });
  if (!product) {
    throw ApiError.notFound("PRODUCT_NOT_FOUND", "Product not found");
  }

  const variants = await prisma.productVariant.findMany({
    where: { productId },
    select: { id: true },
  });
  const knownIds = new Set(variants.map((variant) => variant.id));
  const unknown = input.variants.filter((entry) => !knownIds.has(entry.variantId));
  if (unknown.length > 0) {
    throw ApiError.badRequest(
      "VARIANT_NOT_FOUND",
      "Variant does not belong to this product",
      unknown.map((entry) => ({ variantId: entry.variantId })),
    );
  }

  await prisma.$transaction(
    input.variants.map((entry) =>
      prisma.productVariant.update({
        where: { id: entry.variantId },
        data: { stock: entry.stock },
      }),
    ),
  );

  const updated = await prisma.productVariant.findMany({
    where: { productId },
    include: variantInclude,
    orderBy: variantOrder,
  });
  return updated.map(toInventoryItem);
}

/**
 * Décrémente le stock des variantes à la confirmation de commande.
 * Décrément conditionnel atomique (`stock >= quantité`) : en cas de stock
 * insuffisant ou de variante désactivée, lève `INSUFFICIENT_STOCK` (la
 * transaction appelante est annulée).
 */
export async function reserveStock(tx: DbClient, lines: readonly StockLine[]): Promise<void> {
  for (const line of lines) {
    const result = await tx.productVariant.updateMany({
      where: { id: line.variantId, isActive: true, stock: { gte: line.quantity } },
      data: { stock: { decrement: line.quantity } },
    });
    if (result.count === 0) {
      throw new InsufficientStockError([
        { variantId: line.variantId, requested: line.quantity },
      ]);
    }
  }
}

/** Rend le stock réservé lorsqu'une commande est annulée. */
export async function releaseStock(tx: DbClient, lines: readonly StockLine[]): Promise<void> {
  for (const line of lines) {
    await tx.productVariant.updateMany({
      where: { id: line.variantId },
      data: { stock: { increment: line.quantity } },
    });
  }
}
