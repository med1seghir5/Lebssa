import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { createApp } from "../../src/app";
import { prisma } from "../../src/config/database";
import {
  accountSession,
  apiRequest,
  createCatalogFixture,
  getWithCookie,
  resetDatabase,
} from "./helpers";

const app = createApp();

beforeEach(resetDatabase);

after(async () => {
  await prisma.$disconnect();
});

test("GET /api/inventory : réservé Admin, liste des variantes avec état de stock", async () => {
  const fx = await createCatalogFixture();
  await prisma.productVariant.update({ where: { id: fx.largeVariantId }, data: { stock: 0 } });

  const anonymous = await getWithCookie(app, "/api/inventory");
  assert.equal(anonymous.status, 401);

  const customer = await accountSession(app, "CUSTOMER");
  const forbidden = await getWithCookie(app, "/api/inventory", customer.cookie);
  assert.equal(forbidden.status, 403);

  const admin = await accountSession(app, "ADMIN");
  const list = await getWithCookie(app, "/api/inventory", admin.cookie);
  assert.equal(list.status, 200);
  assert.equal(list.body.data.total, 2);
  assert.equal(list.body.data.items[0].productName, "Sweat écru");

  const bySize = new Map(
    list.body.data.items.map((item: { size: string; stock: number; inStock: boolean }) => [
      item.size,
      item,
    ]),
  );
  assert.equal(bySize.get("M").stock, 5);
  assert.equal(bySize.get("M").inStock, true);
  assert.equal(bySize.get("L").inStock, false);

  const searchMiss = await getWithCookie(app, "/api/inventory?search=inconnu", admin.cookie);
  assert.equal(searchMiss.body.data.total, 0);

  const paginated = await getWithCookie(app, "/api/inventory?pageSize=1&page=2", admin.cookie);
  assert.equal(paginated.body.data.items.length, 1);
  assert.equal(paginated.body.data.totalPages, 2);
});

test("PATCH /api/inventory/:productId : mise à jour des quantités, validations", async () => {
  const fx = await createCatalogFixture();
  const admin = await accountSession(app, "ADMIN");

  const customer = await accountSession(app, "CUSTOMER");
  const forbidden = await apiRequest(
    app,
    "patch",
    `/api/inventory/${fx.productId}`,
    { cookie: customer.cookie },
  ).send({ variants: [{ variantId: fx.mediumVariantId, stock: 10 }] });
  assert.equal(forbidden.status, 403);

  const updated = await apiRequest(
    app,
    "patch",
    `/api/inventory/${fx.productId}`,
    { cookie: admin.cookie },
  ).send({
    variants: [
      { variantId: fx.mediumVariantId, stock: 12 },
      { variantId: fx.largeVariantId, stock: 0 },
    ],
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.length, 2);
  const bySize = new Map(
    updated.body.data.map((item: { size: string; stock: number; inStock: boolean }) => [
      item.size,
      item,
    ]),
  );
  assert.equal(bySize.get("M").stock, 12);
  assert.equal(bySize.get("L").stock, 0);
  assert.equal(bySize.get("L").inStock, false);

  const negative = await apiRequest(
    app,
    "patch",
    `/api/inventory/${fx.productId}`,
    { cookie: admin.cookie },
  ).send({ variants: [{ variantId: fx.mediumVariantId, stock: -1 }] });
  assert.equal(negative.status, 400);

  const empty = await apiRequest(
    app,
    "patch",
    `/api/inventory/${fx.productId}`,
    { cookie: admin.cookie },
  ).send({ variants: [] });
  assert.equal(empty.status, 400);

  const otherCategory = await prisma.category.create({
    data: { name: "Autres", slug: `autres-${Date.now()}` },
  });
  const otherProduct = await prisma.product.create({
    data: {
      name: "Autre",
      slug: `autre-${Date.now()}`,
      price: "10.00",
      categoryId: otherCategory.id,
      status: "PUBLISHED",
    },
  });
  const foreignVariant = await prisma.productVariant.create({
    data: { productId: otherProduct.id, size: "S", color: "Noir", stock: 1 },
  });

  const mismatched = await apiRequest(
    app,
    "patch",
    `/api/inventory/${fx.productId}`,
    { cookie: admin.cookie },
  ).send({ variants: [{ variantId: foreignVariant.id, stock: 3 }] });
  assert.equal(mismatched.status, 400);
  assert.equal(mismatched.body.error.code, "VARIANT_NOT_FOUND");

  const unknownProduct = await apiRequest(
    app,
    "patch",
    "/api/inventory/6b7c5e0a-1c1c-4e9c-9a43-58e2f2a0d111",
    { cookie: admin.cookie },
  ).send({ variants: [{ variantId: fx.mediumVariantId, stock: 3 }] });
  assert.equal(unknownProduct.status, 404);
});
