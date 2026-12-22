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
} from "../shop/helpers";

const app = createApp();

beforeEach(resetDatabase);

after(async () => {
  await prisma.$disconnect();
});

test("GET /api/dashboard/metrics : réservé Admin, revenus hors annulées et état du stock", async () => {
  const anonymous = await getWithCookie(app, "/api/dashboard/metrics");
  assert.equal(anonymous.status, 401);

  const customer = await accountSession(app, "CUSTOMER");
  const forbidden = await getWithCookie(app, "/api/dashboard/metrics", customer.cookie);
  assert.equal(forbidden.status, 403);

  const driver = await accountSession(app, "DELIVERY_DRIVER");
  const driverForbidden = await getWithCookie(app, "/api/dashboard/metrics", driver.cookie);
  assert.equal(driverForbidden.status, 403);

  const admin = await accountSession(app, "ADMIN");
  const emails = captureResendEmails();
  try {
    const fx = await createCatalogFixture();

    const empty = await getWithCookie(app, "/api/dashboard/metrics", admin.cookie);
    assert.equal(empty.status, 200);
    assert.equal(empty.body.data.revenue.total, "0.00");
    assert.equal(empty.body.data.revenue.orders, 0);
    assert.deepEqual(empty.body.data.orders.byStatus, {
      CONFIRMED: 0,
      DISPATCHED: 0,
      DELIVERED: 0,
      CANCELLED: 0,
    });
    assert.equal(empty.body.data.stock.variants, 2);
    assert.equal(empty.body.data.stock.units, 7);
    assert.equal(empty.body.data.stock.outOfStock, 0);
    assert.equal(empty.body.data.stock.lowStock, 2);
    assert.equal(empty.body.data.stock.lowStockThreshold, 5);
    assert.equal(empty.body.data.revenue.changePercent, null);
    assert.equal(empty.body.data.customers.total, 1);
    assert.equal(empty.body.data.revenueSeries.length, 14);
    assert.deepEqual(empty.body.data.revenueSeries.at(-1), {
      date: new Date().toISOString().slice(0, 10),
      revenue: "0.00",
      orders: 0,
    });
    assert.deepEqual(empty.body.data.recentOrders, []);
    assert.equal(empty.body.data.lowStockVariants.length, 2);
    assert.equal(empty.body.data.lowStockVariants[0].stock, 2);
    assert.equal(empty.body.data.lowStockVariants[0].size, "L");

    const first = await placeOrder(app, customer.cookie, [
      { variantId: fx.mediumVariantId, quantity: 2 },
    ]);
    const second = await placeOrder(app, customer.cookie, [
      { variantId: fx.largeVariantId, quantity: 1 },
    ]);
    assert.equal(first.status, 201);
    assert.equal(second.status, 201);

    const afterOrders = await getWithCookie(app, "/api/dashboard/metrics", admin.cookie);
    assert.equal(afterOrders.body.data.revenue.total, "361.50");
    assert.equal(afterOrders.body.data.revenue.orders, 2);
    assert.equal(afterOrders.body.data.orders.total, 2);
    assert.equal(afterOrders.body.data.orders.byStatus.CONFIRMED, 2);
    assert.equal(afterOrders.body.data.stock.units, 4);
    assert.equal(afterOrders.body.data.stock.outOfStock, 0);
    assert.equal(afterOrders.body.data.revenue.changePercent, null);
    assert.equal(afterOrders.body.data.revenueSeries.at(-1).revenue, "361.50");
    assert.equal(afterOrders.body.data.revenueSeries.at(-1).orders, 2);
    assert.equal(afterOrders.body.data.recentOrders.length, 2);
    assert.equal(afterOrders.body.data.recentOrders[0].number, second.body.data.number);
    assert.equal(afterOrders.body.data.recentOrders[0].customerName, "Amina Diallo");

    await apiRequest(
      app,
      "patch",
      `/api/orders/${second.body.data.id}/status`,
      { cookie: admin.cookie },
    ).send({ status: "CANCELLED" });

    const afterCancel = await getWithCookie(app, "/api/dashboard/metrics", admin.cookie);
    assert.equal(afterCancel.body.data.revenue.total, "241.00");
    assert.equal(afterCancel.body.data.revenue.orders, 1);
    assert.equal(afterCancel.body.data.orders.total, 2);
    assert.equal(afterCancel.body.data.orders.byStatus.CONFIRMED, 1);
    assert.equal(afterCancel.body.data.orders.byStatus.CANCELLED, 1);
    assert.equal(afterCancel.body.data.stock.units, 5);
  } finally {
    emails.restore();
  }
});
