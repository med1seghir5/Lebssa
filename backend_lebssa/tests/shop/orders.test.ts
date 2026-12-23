import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { createApp } from "../../src/app";
import { prisma } from "../../src/config/database";
import { captureResendEmails } from "../setup/resend";
import {
  accountSession,
  apiRequest,
  createCatalogFixture,
  getWithCookie,
  placeOrder,
  resetDatabase,
} from "./helpers";

const app = createApp();

beforeEach(resetDatabase);

after(async () => {
  await prisma.$disconnect();
});

test("commandes : chaque User ne voit que les siennes, l'Admin voit tout", async () => {
  const emails = captureResendEmails();
  try {
    const fx = await createCatalogFixture();
    const alice = await accountSession(app, "CUSTOMER");
    const bob = await accountSession(app, "CUSTOMER");
    const admin = await accountSession(app, "ADMIN");

    const aliceOrder = await placeOrder(app, alice.cookie, [
      { variantId: fx.mediumVariantId, quantity: 1 },
    ]);
    const bobOrder = await placeOrder(app, bob.cookie, [
      { variantId: fx.largeVariantId, quantity: 1 },
    ]);
    assert.equal(aliceOrder.status, 201);
    assert.equal(bobOrder.status, 201);

    const anonymous = await getWithCookie(app, "/api/orders");
    assert.equal(anonymous.status, 401);

    const aliceList = await getWithCookie(app, "/api/orders", alice.cookie);
    assert.equal(aliceList.status, 200);
    assert.equal(aliceList.body.data.length, 1);
    assert.equal(aliceList.body.data[0].id, aliceOrder.body.data.id);
    assert.equal(aliceList.body.data[0].subtotal, "120.50");

    const bobList = await getWithCookie(app, "/api/orders", bob.cookie);
    assert.equal(bobList.body.data.length, 1);
    assert.equal(bobList.body.data[0].id, bobOrder.body.data.id);

    const adminList = await getWithCookie(app, "/api/orders", admin.cookie);
    assert.equal(adminList.body.data.length, 2);

    const aliceDetail = await getWithCookie(
      app,
      `/api/orders/${aliceOrder.body.data.id}`,
      alice.cookie,
    );
    assert.equal(aliceDetail.status, 200);
    assert.equal(aliceDetail.body.data.items.length, 1);
    assert.equal(aliceDetail.body.data.items[0].productName, "Sweat écru");
    assert.equal(aliceDetail.body.data.statusHistory.length, 1);

    const aliceReadingBob = await getWithCookie(
      app,
      `/api/orders/${bobOrder.body.data.id}`,
      alice.cookie,
    );
    assert.equal(aliceReadingBob.status, 404);
    assert.equal(aliceReadingBob.body.error.code, "ORDER_NOT_FOUND");

    const adminReadingAlice = await getWithCookie(
      app,
      `/api/orders/${aliceOrder.body.data.id}`,
      admin.cookie,
    );
    assert.equal(adminReadingAlice.status, 200);

    const invalidId = await getWithCookie(app, "/api/orders/not-a-uuid", alice.cookie);
    assert.equal(invalidId.status, 400);

    const unknownId = await getWithCookie(
      app,
      "/api/orders/6b7c5e0a-1c1c-4e9c-9a43-58e2f2a0d111",
      alice.cookie,
    );
    assert.equal(unknownId.status, 404);
  } finally {
    emails.restore();
  }
});

test("changement de statut : réservé Admin, transitions contrôlées, annulation rend le stock", async () => {
  const emails = captureResendEmails();
  try {
    const fx = await createCatalogFixture();
    const customer = await accountSession(app, "CUSTOMER");
    const admin = await accountSession(app, "ADMIN");

    const placed = await placeOrder(app, customer.cookie, [
      { variantId: fx.mediumVariantId, quantity: 2 },
    ]);
    const orderId = placed.body.data.id as string;

    const forbidden = await apiRequest(
      app,
      "patch",
      `/api/orders/${orderId}/status`,
      { cookie: customer.cookie },
    ).send({ status: "CANCELLED" });
    assert.equal(forbidden.status, 403);

    const skipped = await apiRequest(
      app,
      "patch",
      `/api/orders/${orderId}/status`,
      { cookie: admin.cookie },
    ).send({ status: "DELIVERED" });
    assert.equal(skipped.status, 409);
    assert.equal(skipped.body.error.code, "INVALID_ORDER_STATUS");

    assert.equal(
      (await prisma.productVariant.findUniqueOrThrow({ where: { id: fx.mediumVariantId } })).stock,
      3,
    );

    const cancelled = await apiRequest(
      app,
      "patch",
      `/api/orders/${orderId}/status`,
      { cookie: admin.cookie },
    ).send({ status: "CANCELLED", note: "Client injoignable" });
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.body.data.status, "CANCELLED");
    assert.equal(cancelled.body.data.statusHistory.length, 2);
    assert.equal(cancelled.body.data.statusHistory[1].note, "Client injoignable");

    const stored = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    assert.ok(stored.cancelledAt instanceof Date);
    assert.equal(stored.status, "CANCELLED");

    assert.equal(
      (await prisma.productVariant.findUniqueOrThrow({ where: { id: fx.mediumVariantId } })).stock,
      5,
    );

    const afterCancel = await apiRequest(
      app,
      "patch",
      `/api/orders/${orderId}/status`,
      { cookie: admin.cookie },
    ).send({ status: "DISPATCHED" });
    assert.equal(afterCancel.status, 409);

    const secondOrder = await placeOrder(app, customer.cookie, [
      { variantId: fx.largeVariantId, quantity: 1 },
    ]);
    const secondId = secondOrder.body.data.id as string;

    const dispatched = await apiRequest(
      app,
      "patch",
      `/api/orders/${secondId}/status`,
      { cookie: admin.cookie },
    ).send({ status: "DISPATCHED" });
    assert.equal(dispatched.status, 200);
    assert.equal(dispatched.body.data.status, "DISPATCHED");
    assert.equal(typeof dispatched.body.data.dispatchedAt, "string");

    const delivered = await apiRequest(
      app,
      "patch",
      `/api/orders/${secondId}/status`,
      { cookie: admin.cookie },
    ).send({ status: "DELIVERED" });
    assert.equal(delivered.status, 200);
    assert.equal(delivered.body.data.status, "DELIVERED");
    assert.equal(typeof delivered.body.data.deliveredAt, "string");
    assert.equal(delivered.body.data.statusHistory.length, 3);
  } finally {
    emails.restore();
  }
});

test("dispatch et livraison : Admin assigne un livreur, le livreur assigné confirme la remise", async () => {
  const emails = captureResendEmails();
  try {
    const fx = await createCatalogFixture();
    const customer = await accountSession(app, "CUSTOMER");
    const admin = await accountSession(app, "ADMIN");
    const driver = await accountSession(app, "DELIVERY_DRIVER");
    const otherDriver = await accountSession(app, "DELIVERY_DRIVER");

    const placed = await placeOrder(app, customer.cookie, [
      { variantId: fx.mediumVariantId, quantity: 1 },
    ]);
    const orderId = placed.body.data.id as string;

    const customerDispatch = await apiRequest(
      app,
      "patch",
      `/api/orders/${orderId}/dispatch`,
      { cookie: customer.cookie },
    ).send({ deliveryDriverId: driver.user.id });
    assert.equal(customerDispatch.status, 403);

    const invalidDriver = await apiRequest(
      app,
      "patch",
      `/api/orders/${orderId}/dispatch`,
      { cookie: admin.cookie },
    ).send({ deliveryDriverId: customer.user.id });
    assert.equal(invalidDriver.status, 400);
    assert.equal(invalidDriver.body.error.code, "INVALID_DELIVERY_DRIVER");

    const dispatched = await apiRequest(
      app,
      "patch",
      `/api/orders/${orderId}/dispatch`,
      { cookie: admin.cookie },
    ).send({ deliveryDriverId: driver.user.id });
    assert.equal(dispatched.status, 200);
    assert.equal(dispatched.body.data.status, "DISPATCHED");

    const stored = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    assert.equal(stored.deliveryDriverId, driver.user.id);
    assert.ok(stored.dispatchedAt instanceof Date);

    // Le livreur assigné voit la commande dispatchée (liste + détail) ; l'autre livreur non.
    const driverList = await getWithCookie(app, "/api/orders", driver.cookie);
    assert.equal(driverList.status, 200);
    assert.deepEqual(
      driverList.body.data.map((order: { id: string }) => order.id),
      [orderId],
    );
    const driverDetail = await getWithCookie(app, `/api/orders/${orderId}`, driver.cookie);
    assert.equal(driverDetail.status, 200);
    assert.equal(driverDetail.body.data.status, "DISPATCHED");
    assert.equal(driverDetail.body.data.shippingLine1.length > 0, true);
    const otherDriverList = await getWithCookie(app, "/api/orders", otherDriver.cookie);
    assert.deepEqual(otherDriverList.body.data, []);
    const otherDriverDetail = await getWithCookie(app, `/api/orders/${orderId}`, otherDriver.cookie);
    assert.equal(otherDriverDetail.status, 404);

    const dispatchAgain = await apiRequest(
      app,
      "patch",
      `/api/orders/${orderId}/dispatch`,
      { cookie: admin.cookie },
    ).send({ deliveryDriverId: driver.user.id });
    assert.equal(dispatchAgain.status, 409);

    const wrongDriver = await apiRequest(
      app,
      "patch",
      `/api/orders/${orderId}/delivery`,
      { cookie: otherDriver.cookie },
    ).send({});
    assert.equal(wrongDriver.status, 403);

    const customerDeliver = await apiRequest(
      app,
      "patch",
      `/api/orders/${orderId}/delivery`,
      { cookie: customer.cookie },
    ).send({});
    assert.equal(customerDeliver.status, 403);

    const delivered = await apiRequest(
      app,
      "patch",
      `/api/orders/${orderId}/delivery`,
      { cookie: driver.cookie },
    ).send({ note: "Colis remis en main propre" });
    assert.equal(delivered.status, 200);
    assert.equal(delivered.body.data.status, "DELIVERED");
    assert.equal(typeof delivered.body.data.deliveredAt, "string");
    assert.equal(delivered.body.data.statusHistory.at(-1).note, "Colis remis en main propre");

    const deliverAgain = await apiRequest(
      app,
      "patch",
      `/api/orders/${orderId}/delivery`,
      { cookie: driver.cookie },
    ).send({});
    assert.equal(deliverAgain.status, 409);

    const visibleToCustomer = await getWithCookie(app, `/api/orders/${orderId}`, customer.cookie);
    assert.equal(visibleToCustomer.body.data.status, "DELIVERED");
  } finally {
    emails.restore();
  }
});

test("changement de statut : e-mail au client à chaque transition (dispatch, remise, annulation)", async () => {
  const emails = captureResendEmails();
  try {
    const fx = await createCatalogFixture();
    const customer = await accountSession(app, "CUSTOMER");
    const admin = await accountSession(app, "ADMIN");
    const driver = await accountSession(app, "DELIVERY_DRIVER");

    const placed = await placeOrder(app, customer.cookie, [
      { variantId: fx.mediumVariantId, quantity: 1 },
    ]);
    const orderId = placed.body.data.id as string;
    const { number, contactEmail } = placed.body.data;

    await apiRequest(app, "patch", `/api/orders/${orderId}/dispatch`, {
      cookie: admin.cookie,
    }).send({ deliveryDriverId: driver.user.id });

    const dispatchedEmail = emails.sent.at(-1);
    assert.equal(dispatchedEmail?.to, contactEmail);
    assert.match(String(dispatchedEmail?.subject), /dispatched for delivery/);
    assert.ok(String(dispatchedEmail?.text).includes(`/account/orders/${orderId}`));

    await apiRequest(app, "patch", `/api/orders/${orderId}/delivery`, {
      cookie: driver.cookie,
    }).send({ note: "Colis remis en main propre" });

    const deliveredEmail = emails.sent.at(-1);
    assert.match(String(deliveredEmail?.subject), /delivered/);
    assert.ok(String(deliveredEmail?.text).includes("Colis remis en main propre"));

    const secondOrder = await placeOrder(app, customer.cookie, [
      { variantId: fx.largeVariantId, quantity: 1 },
    ]);
    const secondId = secondOrder.body.data.id as string;
    await apiRequest(app, "patch", `/api/orders/${secondId}/status`, {
      cookie: admin.cookie,
    }).send({ status: "CANCELLED", note: "Client injoignable" });

    const cancelledEmail = emails.sent.at(-1);
    assert.equal(cancelledEmail?.to, contactEmail);
    assert.match(String(cancelledEmail?.subject), /cancelled/);
    assert.ok(String(cancelledEmail?.text).includes("Client injoignable"));
    assert.ok(String(secondOrder.body.data.number).startsWith("LB-"));
    assert.ok(String(cancelledEmail?.text).includes(secondOrder.body.data.number));
  } finally {
    emails.restore();
  }
});

test("changement de statut : un échec d'e-mail n'annule pas la transition", async () => {
  const emails = captureResendEmails({ fail: true });
  try {
    const fx = await createCatalogFixture();
    const customer = await accountSession(app, "CUSTOMER");
    const admin = await accountSession(app, "ADMIN");

    const placed = await placeOrder(app, customer.cookie, [
      { variantId: fx.mediumVariantId, quantity: 1 },
    ]);
    const orderId = placed.body.data.id as string;

    const cancelled = await apiRequest(app, "patch", `/api/orders/${orderId}/status`, {
      cookie: admin.cookie,
    }).send({ status: "CANCELLED" });
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.body.data.status, "CANCELLED");
  } finally {
    emails.restore();
  }
});

test("annulation concurrente : une seule réussit, le stock n'est rendu qu'une fois", async () => {
  const emails = captureResendEmails();
  try {
    const fx = await createCatalogFixture();
    const customer = await accountSession(app, "CUSTOMER");
    const admin = await accountSession(app, "ADMIN");

    const placed = await placeOrder(app, customer.cookie, [
      { variantId: fx.mediumVariantId, quantity: 2 },
    ]);
    const orderId = placed.body.data.id as string;
    assert.equal(
      (await prisma.productVariant.findUniqueOrThrow({ where: { id: fx.mediumVariantId } })).stock,
      3,
    );

    const cancel = () =>
      apiRequest(app, "patch", `/api/orders/${orderId}/status`, {
        cookie: admin.cookie,
      }).send({ status: "CANCELLED" });

    const responses = await Promise.all([cancel(), cancel()]);
    assert.deepEqual(
      responses.map((response) => response.status).sort(),
      [200, 409],
    );

    const variant = await prisma.productVariant.findUniqueOrThrow({
      where: { id: fx.mediumVariantId },
    });
    assert.equal(variant.stock, 5);

    const cancelledHistory = await prisma.orderStatusHistory.findMany({
      where: { orderId, status: "CANCELLED" },
    });
    assert.equal(cancelledHistory.length, 1);
  } finally {
    emails.restore();
  }
});
