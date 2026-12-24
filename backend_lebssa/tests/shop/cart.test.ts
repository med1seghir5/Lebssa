import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import request from "supertest";
import { createApp } from "../../src/app";
import { env } from "../../src/config/env";
import { prisma } from "../../src/config/database";
import { captureResendEmails } from "../setup/resend";
import {
  CHECKOUT_BODY,
  accountSession,
  apiRequest,
  cartCookieFrom,
  createCatalogFixture,
  createCategoryRecord,
  createProductRecord,
  getWithCookie,
  resetDatabase,
} from "./helpers";

const app = createApp();

beforeEach(resetDatabase);

after(async () => {
  await prisma.$disconnect();
});

test("panier invité : cookie httpOnly, cumul des quantités, modification, suppression", async () => {
  const fx = await createCatalogFixture();

  const empty = await getWithCookie(app, "/api/cart");
  assert.equal(empty.status, 200);
  assert.deepEqual(empty.body.data, { id: null, items: [], subtotal: "0.00" });
  assert.equal(empty.headers["set-cookie"], undefined);

  const added = await apiRequest(app, "post", "/api/cart/items").send({
    variantId: fx.mediumVariantId,
    quantity: 2,
  });
  assert.equal(added.status, 200);
  assert.equal(added.body.data.items.length, 1);
  assert.equal(added.body.data.items[0].quantity, 2);
  assert.equal(added.body.data.items[0].variant.product.price, "120.50");
  assert.equal(added.body.data.items[0].variant.product.images.length, 1);
  assert.equal(added.body.data.subtotal, "241.00");

  const guestCookie = cartCookieFrom(added);
  assert.match(guestCookie, /^lebassti_cart=[a-f0-9]{64}$/);
  const setCookie = String((added.headers["set-cookie"] as string[])[0]);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /Path=\/api/i);
  assert.match(setCookie, /SameSite=Lax/i);

  const again = await apiRequest(app, "post", "/api/cart/items", { cookie: guestCookie }).send({
    variantId: fx.mediumVariantId,
    quantity: 1,
  });
  assert.equal(again.status, 200);
  assert.equal(again.body.data.items.length, 1);
  assert.equal(again.body.data.items[0].quantity, 3);
  assert.equal(again.body.data.subtotal, "361.50");

  const read = await getWithCookie(app, "/api/cart", guestCookie);
  assert.equal(read.body.data.items[0].quantity, 3);

  const itemId = again.body.data.items[0].id as string;

  const patched = await apiRequest(app, "patch", `/api/cart/items/${itemId}`, {
    cookie: guestCookie,
  }).send({ quantity: 5 });
  assert.equal(patched.status, 200);
  assert.equal(patched.body.data.items[0].quantity, 5);
  assert.equal(patched.body.data.subtotal, "602.50");

  const tooHigh = await apiRequest(app, "patch", `/api/cart/items/${itemId}`, {
    cookie: guestCookie,
  }).send({ quantity: 6 });
  assert.equal(tooHigh.status, 409);
  assert.equal(tooHigh.body.error.code, "INSUFFICIENT_STOCK");

  const zero = await apiRequest(app, "patch", `/api/cart/items/${itemId}`, {
    cookie: guestCookie,
  }).send({ quantity: 0 });
  assert.equal(zero.status, 400);

  const tooManyOnAdd = await apiRequest(app, "post", "/api/cart/items", {
    cookie: guestCookie,
  }).send({ variantId: fx.largeVariantId, quantity: 3 });
  assert.equal(tooManyOnAdd.status, 409);
  assert.equal(tooManyOnAdd.body.error.code, "INSUFFICIENT_STOCK");

  const deleted = await apiRequest(app, "delete", `/api/cart/items/${itemId}`, {
    cookie: guestCookie,
  });
  assert.equal(deleted.status, 200);
  assert.equal(deleted.body.data.items.length, 0);
  assert.equal(deleted.body.data.subtotal, "0.00");

  const deletedAgain = await apiRequest(app, "delete", `/api/cart/items/${itemId}`, {
    cookie: guestCookie,
  });
  assert.equal(deletedAgain.status, 404);

  const unknownVariant = await apiRequest(app, "post", "/api/cart/items").send({
    variantId: "6b7c5e0a-1c1c-4e9c-9a43-58e2f2a0d111",
    quantity: 1,
  });
  assert.equal(unknownVariant.status, 404);
  assert.equal(unknownVariant.body.error.code, "VARIANT_NOT_FOUND");
});

test("panier : origine exigée sur les mutations et article non publié refusé", async () => {
  const fx = await createCatalogFixture();

  const noOrigin = await request(app)
    .post("/api/cart/items")
    .set("X-Forwarded-For", "198.51.100.44")
    .send({ variantId: fx.mediumVariantId, quantity: 1 });
  assert.equal(noOrigin.status, 403);
  assert.equal(noOrigin.body.error.code, "CSRF_REJECTED");

  const draftCategory = await createCategoryRecord({
    name: "Brouillons",
    slug: `brouillons-${Date.now()}`,
  });
  const draft = await createProductRecord(draftCategory.id, {
    name: "Brouillon",
    slug: `brouillon-${Date.now()}`,
    status: "DRAFT",
  });
  const draftVariant = await prisma.productVariant.create({
    data: { productId: draft.id, size: "M", color: "Noir", stock: 5 },
  });

  const response = await apiRequest(app, "post", "/api/cart/items").send({
    variantId: draftVariant.id,
    quantity: 1,
  });
  assert.equal(response.status, 409);
  assert.equal(response.body.error.code, "PRODUCT_UNAVAILABLE");

  const inactive = await prisma.productVariant.create({
    data: { productId: fx.productId, size: "XL", color: "Écru", stock: 3, isActive: false },
  });
  const inactiveResponse = await apiRequest(app, "post", "/api/cart/items").send({
    variantId: inactive.id,
    quantity: 1,
  });
  assert.equal(inactiveResponse.status, 404);

  assert.equal(env.CORS_ORIGIN.startsWith("http"), true);
});

test("panier : à la connexion, le panier invité est fusionné dans celui du compte", async () => {
  const fx = await createCatalogFixture();

  const guestAdd = await apiRequest(app, "post", "/api/cart/items").send({
    variantId: fx.mediumVariantId,
    quantity: 2,
  });
  const guestCookie = cartCookieFrom(guestAdd);

  const { user, cookie: userCookie } = await accountSession(app, "CUSTOMER");
  const userAdd = await apiRequest(app, "post", "/api/cart/items", { cookie: userCookie }).send({
    variantId: fx.mediumVariantId,
    quantity: 1,
  });
  assert.equal(userAdd.status, 200);
  assert.equal(userAdd.body.data.items[0].quantity, 1);

  const merged = await getWithCookie(app, "/api/cart", `${userCookie}; ${guestCookie}`);
  assert.equal(merged.status, 200);
  assert.equal(merged.body.data.items.length, 1);
  assert.equal(merged.body.data.items[0].quantity, 3);
  assert.equal(merged.body.data.subtotal, "361.50");

  const cleared = (merged.headers["set-cookie"] as string[] | undefined)?.find((header) =>
    header.startsWith("lebassti_cart="),
  );
  assert.ok(cleared, "Expected the guest cookie to be cleared");
  assert.match(cleared, /Max-Age=0|Expires=Thu, 01 Jan 1970/i);

  const guestCart = await prisma.cart.findUnique({
    where: { guestToken: guestCookie.replace("lebassti_cart=", "") },
  });
  assert.equal(guestCart, null);

  const userCart = await prisma.cart.findUniqueOrThrow({
    where: { userId: user.id },
    include: { items: true },
  });
  assert.equal(userCart.items.length, 1);
  assert.equal(userCart.items[0]?.quantity, 3);
});

test("checkout : commande CONFIRMED, stock décrémenté, panier vidé, e-mail envoyé", async () => {
  const fx = await createCatalogFixture();
  const { cookie } = await accountSession(app, "CUSTOMER");

  await apiRequest(app, "post", "/api/cart/items", { cookie }).send({
    variantId: fx.mediumVariantId,
    quantity: 2,
  });
  await apiRequest(app, "post", "/api/cart/items", { cookie }).send({
    variantId: fx.largeVariantId,
    quantity: 1,
  });

  const emails = captureResendEmails();
  try {
    const response = await apiRequest(app, "post", "/api/cart/checkout", { cookie }).send(
      CHECKOUT_BODY,
    );

    assert.equal(response.status, 201);
    const order = response.body.data;
    assert.match(order.number, /^LB-\d{8}-[0-9A-F]{8}$/);
    assert.equal(order.status, "CONFIRMED");
    assert.equal(order.subtotal, "361.50");
    assert.equal(order.total, "361.50");
    assert.equal(order.currency, "DZD");
    assert.equal(order.contactEmail, "amina@example.com");
    assert.equal(order.shippingLine2, "Appt 3");
    assert.equal(order.items.length, 2);
    assert.equal(order.statusHistory.length, 1);
    assert.equal(order.statusHistory[0].status, "CONFIRMED");
    assert.equal(order.dispatchedAt, null);
    assert.equal(order.deliveredAt, null);

    const medium = await prisma.productVariant.findUniqueOrThrow({
      where: { id: fx.mediumVariantId },
    });
    assert.equal(medium.stock, 3);
    const large = await prisma.productVariant.findUniqueOrThrow({
      where: { id: fx.largeVariantId },
    });
    assert.equal(large.stock, 1);

    const cart = await getWithCookie(app, "/api/cart", cookie);
    assert.equal(cart.body.data.items.length, 0);
    assert.equal(cart.body.data.subtotal, "0.00");

    assert.equal(emails.sent.length, 1);
    assert.equal(emails.sent[0]?.to, "amina@example.com");
    assert.match(String(emails.sent[0]?.text), /within 2 days/);
    assert.match(String(emails.sent[0]?.text), new RegExp(order.number));
    assert.match(String(emails.sent[0]?.text), new RegExp(`/account/orders/${order.id}`));
  } finally {
    emails.restore();
  }
});

test("checkout : authentification obligatoire, panier vide, validation, stock et produit indisponible", async () => {
  const fx = await createCatalogFixture();

  const anonymous = await apiRequest(app, "post", "/api/cart/checkout").send(CHECKOUT_BODY);
  assert.equal(anonymous.status, 401);

  const { cookie } = await accountSession(app, "CUSTOMER");

  const emptyCart = await apiRequest(app, "post", "/api/cart/checkout", { cookie }).send(
    CHECKOUT_BODY,
  );
  assert.equal(emptyCart.status, 400);
  assert.equal(emptyCart.body.error.code, "CART_EMPTY");

  await apiRequest(app, "post", "/api/cart/items", { cookie }).send({
    variantId: fx.largeVariantId,
    quantity: 2,
  });

  const invalid = await apiRequest(app, "post", "/api/cart/checkout", { cookie }).send({
    ...CHECKOUT_BODY,
    contactEmail: "not-an-email",
  });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.error.code, "VALIDATION_ERROR");

  const unknownField = await apiRequest(app, "post", "/api/cart/checkout", { cookie }).send({
    ...CHECKOUT_BODY,
    extra: true,
  });
  assert.equal(unknownField.status, 400);

  // Stock insuffisant au moment de la confirmation : rien n'est écrit.
  await prisma.productVariant.update({
    where: { id: fx.largeVariantId },
    data: { stock: 1 },
  });
  const insufficient = await apiRequest(app, "post", "/api/cart/checkout", { cookie }).send(
    CHECKOUT_BODY,
  );
  assert.equal(insufficient.status, 409);
  assert.equal(insufficient.body.error.code, "INSUFFICIENT_STOCK");
  assert.equal(await prisma.order.count(), 0);
  const large = await prisma.productVariant.findUniqueOrThrow({
    where: { id: fx.largeVariantId },
  });
  assert.equal(large.stock, 1);

  // Produit dépublié après l'ajout au panier.
  await prisma.productVariant.update({
    where: { id: fx.largeVariantId },
    data: { stock: 5 },
  });
  await prisma.product.update({ where: { id: fx.productId }, data: { status: "DRAFT" } });
  const unavailable = await apiRequest(app, "post", "/api/cart/checkout", { cookie }).send(
    CHECKOUT_BODY,
  );
  assert.equal(unavailable.status, 409);
  assert.equal(unavailable.body.error.code, "PRODUCT_UNAVAILABLE");
  assert.equal(await prisma.order.count(), 0);
});

test("checkout : un échec d'e-mail n'annule pas la commande confirmée", async () => {
  const fx = await createCatalogFixture();
  const { cookie } = await accountSession(app, "CUSTOMER");
  await apiRequest(app, "post", "/api/cart/items", { cookie }).send({
    variantId: fx.mediumVariantId,
    quantity: 1,
  });

  const emails = captureResendEmails({ fail: true });
  try {
    const response = await apiRequest(app, "post", "/api/cart/checkout", { cookie }).send(
      CHECKOUT_BODY,
    );
    assert.equal(response.status, 201);
    assert.equal(await prisma.order.count(), 1);
  } finally {
    emails.restore();
  }
});
