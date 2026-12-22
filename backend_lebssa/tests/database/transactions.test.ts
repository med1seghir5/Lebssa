import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, beforeEach, test } from "node:test";
import { prisma } from "../../src/config/database";
import { ApiError } from "../../src/utils/api-response";
import { toMoney } from "../../src/utils/money";
import { resetDatabase } from "../setup/database";
import "../setup/env";

beforeEach(resetDatabase);

after(async () => {
  await prisma.$disconnect();
});

async function createVariant(stock: number): Promise<string> {
  const suffix = randomUUID().slice(0, 8);
  const category = await prisma.category.create({
    data: { name: `Cat ${suffix}`, slug: `cat-${suffix}` },
  });
  const product = await prisma.product.create({
    data: {
      name: `Product ${suffix}`,
      slug: `product-${suffix}`,
      price: toMoney("10.00"),
      categoryId: category.id,
    },
  });
  const variant = await prisma.productVariant.create({
    data: { productId: product.id, size: "M", color: "Black", stock },
  });
  return variant.id;
}

async function decrementStock(variantId: string, quantity: number): Promise<number> {
  const result = await prisma.productVariant.updateMany({
    where: { id: variantId, isActive: true, stock: { gte: quantity } },
    data: { stock: { decrement: quantity } },
  });
  return result.count;
}

test("transaction : un échec annule toutes les écritures", async () => {
  const email = `rollback-${randomUUID()}@example.com`;

  await assert.rejects(
    prisma.$transaction(async (tx) => {
      await tx.user.create({
        data: { firstName: "Test", lastName: "User", email, passwordHash: "hash" },
      });
      throw ApiError.conflict("FORCED_ROLLBACK", "Forced failure");
    }),
    (error: unknown) => error instanceof ApiError && error.code === "FORCED_ROLLBACK",
  );

  assert.equal(await prisma.user.count({ where: { email } }), 0);
});

test("stock : décrémentation conditionnelle atomique, pas de survente", async () => {
  const variantId = await createVariant(2);

  assert.equal(await decrementStock(variantId, 2), 1);
  const afterFirst = await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } });
  assert.equal(afterFirst.stock, 0);

  // Plus assez de stock : aucune ligne modifiée, stock inchangé.
  assert.equal(await decrementStock(variantId, 2), 0);
  const afterSecond = await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } });
  assert.equal(afterSecond.stock, 0);
});

test("stock : deux décrémentations concurrentes sur la dernière unité, une seule réussit", async () => {
  const variantId = await createVariant(1);

  const results = await Promise.all([
    decrementStock(variantId, 1),
    decrementStock(variantId, 1),
  ]);

  assert.equal(results.reduce((sum, count) => sum + count, 0), 1);
  const variant = await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } });
  assert.equal(variant.stock, 0);
});

test("contraintes : stock négatif, quantité nulle et prix négatif refusés par la base", async () => {
  const variantId = await createVariant(1);

  await assert.rejects(
    prisma.productVariant.update({ where: { id: variantId }, data: { stock: -1 } }),
  );
  const unchanged = await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } });
  assert.equal(unchanged.stock, 1);

  const cart = await prisma.cart.create({ data: {} });
  await assert.rejects(
    prisma.cartItem.create({ data: { cartId: cart.id, variantId, quantity: 0 } }),
  );

  const suffix = randomUUID().slice(0, 8);
  const category = await prisma.category.create({
    data: { name: `Cat ${suffix}`, slug: `cat-${suffix}` },
  });
  await assert.rejects(
    prisma.product.create({
      data: {
        name: "Negative",
        slug: `negative-${suffix}`,
        price: toMoney("-1.00"),
        categoryId: category.id,
      },
    }),
  );
});

test("resetDatabase : vide toutes les tables métier", async () => {
  const variantId = await createVariant(3);
  const cart = await prisma.cart.create({ data: {} });
  await prisma.cartItem.create({ data: { cartId: cart.id, variantId, quantity: 1 } });
  await prisma.user.create({
    data: {
      firstName: "A",
      lastName: "B",
      email: `reset-${randomUUID()}@example.com`,
      passwordHash: "hash",
    },
  });

  await resetDatabase();

  const counts = await Promise.all([
    prisma.user.count(),
    prisma.category.count(),
    prisma.product.count(),
    prisma.productVariant.count(),
    prisma.cart.count(),
    prisma.cartItem.count(),
    prisma.order.count(),
    prisma.orderItem.count(),
    prisma.address.count(),
  ]);
  assert.deepEqual(counts, [0, 0, 0, 0, 0, 0, 0, 0, 0]);
});
