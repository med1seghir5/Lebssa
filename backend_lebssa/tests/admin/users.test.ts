import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { createApp } from "../../src/app";
import { prisma } from "../../src/config/database";
import { createUser } from "../auth/helpers";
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

test("comptes : réservés Admin, liste filtrée et paginée sans jamais exposer le hash", async () => {
  const admin = await accountSession(app, "ADMIN");
  const customer = await accountSession(app, "CUSTOMER");
  await createUser({ firstName: "Sofia", lastName: "Bennani", role: "DELIVERY_DRIVER" });

  const anonymous = await getWithCookie(app, "/api/users");
  assert.equal(anonymous.status, 401);

  const forbidden = await getWithCookie(app, "/api/users", customer.cookie);
  assert.equal(forbidden.status, 403);

  const driver = await accountSession(app, "DELIVERY_DRIVER");
  const driverForbidden = await getWithCookie(app, "/api/users", driver.cookie);
  assert.equal(driverForbidden.status, 403);

  const list = await getWithCookie(app, "/api/users", admin.cookie);
  assert.equal(list.status, 200);
  assert.equal(list.body.data.total, 4);
  assert.equal(
    list.body.data.items.some((user: Record<string, unknown>) => "passwordHash" in user),
    false,
  );

  const search = await getWithCookie(app, "/api/users?search=sofia", admin.cookie);
  assert.equal(search.body.data.total, 1);
  assert.equal(search.body.data.items[0].lastName, "Bennani");

  const byRole = await getWithCookie(app, "/api/users?role=DELIVERY_DRIVER", admin.cookie);
  assert.equal(byRole.body.data.total, 2);

  const paginated = await getWithCookie(app, "/api/users?pageSize=2&page=2", admin.cookie);
  assert.equal(paginated.body.data.items.length, 2);
  assert.equal(paginated.body.data.totalPages, 2);

  const invalidRole = await getWithCookie(app, "/api/users?role=SUPER_ADMIN", admin.cookie);
  assert.equal(invalidRole.status, 400);
});

test("création, lecture et modification d'un compte par l'Admin", async () => {
  const admin = await accountSession(app, "ADMIN");

  const created = await apiRequest(app, "post", "/api/users", { cookie: admin.cookie }).send({
    firstName: "Karim",
    lastName: "Idrissi",
    email: "Karim@Example.com",
    password: "CorrectHorse1",
    role: "DELIVERY_DRIVER",
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.email, "karim@example.com");
  assert.equal(created.body.data.role, "DELIVERY_DRIVER");
  assert.equal(created.body.data.passwordHash, undefined);

  const stored = await prisma.user.findUniqueOrThrow({
    where: { email: "karim@example.com" },
  });
  assert.match(stored.passwordHash, /^\$2[aby]\$/);

  const duplicate = await apiRequest(app, "post", "/api/users", { cookie: admin.cookie }).send({
    firstName: "Karim",
    lastName: "Bis",
    email: "karim@example.com",
    password: "CorrectHorse1",
  });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.error.code, "EMAIL_ALREADY_REGISTERED");

  const weakPassword = await apiRequest(app, "post", "/api/users", { cookie: admin.cookie }).send({
    firstName: "Karim",
    lastName: "Bis",
    email: "karim2@example.com",
    password: "short",
  });
  assert.equal(weakPassword.status, 400);

  const invalidRole = await apiRequest(app, "post", "/api/users", { cookie: admin.cookie }).send({
    firstName: "Karim",
    lastName: "Bis",
    email: "karim3@example.com",
    password: "CorrectHorse1",
    role: "SUPER_ADMIN",
  });
  assert.equal(invalidRole.status, 400);

  const fetched = await getWithCookie(app, `/api/users/${created.body.data.id}`, admin.cookie);
  assert.equal(fetched.status, 200);
  assert.equal(fetched.body.data.firstName, "Karim");

  const missing = await getWithCookie(
    app,
    "/api/users/6b7c5e0a-1c1c-4e9c-9a43-58e2f2a0d111",
    admin.cookie,
  );
  assert.equal(missing.status, 404);

  const updated = await apiRequest(
    app,
    "patch",
    `/api/users/${created.body.data.id}`,
    { cookie: admin.cookie },
  ).send({ firstName: "Karim-Eddine", email: "karim.eddine@example.com" });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.firstName, "Karim-Eddine");
  assert.equal(updated.body.data.email, "karim.eddine@example.com");

  const empty = await apiRequest(
    app,
    "patch",
    `/api/users/${created.body.data.id}`,
    { cookie: admin.cookie },
  ).send({});
  assert.equal(empty.status, 400);

  const promote = await apiRequest(
    app,
    "patch",
    `/api/users/${created.body.data.id}/role`,
    { cookie: admin.cookie },
  ).send({ role: "ADMIN" });
  assert.equal(promote.status, 200);
  assert.equal(promote.body.data.role, "ADMIN");

  const forbidden = await apiRequest(
    app,
    "patch",
    `/api/users/${created.body.data.id}/role`,
    { cookie: (await accountSession(app, "CUSTOMER")).cookie },
  ).send({ role: "CUSTOMER" });
  assert.equal(forbidden.status, 403);
});

test("suppression : compte avec commandes refusé, dernier Admin protégé", async () => {
  const admin = await accountSession(app, "ADMIN");
  const customer = await accountSession(app, "CUSTOMER");
  const otherCustomer = await accountSession(app, "CUSTOMER");

  const emails = captureResendEmails();
  try {
    const fx = await createCatalogFixture();
    const placed = await placeOrder(app, customer.cookie, [
      { variantId: fx.mediumVariantId, quantity: 1 },
    ]);
    assert.equal(placed.status, 201);
  } finally {
    emails.restore();
  }

  const deleteWithOrders = await apiRequest(
    app,
    "delete",
    `/api/users/${customer.user.id}`,
    { cookie: admin.cookie },
  );
  assert.equal(deleteWithOrders.status, 409);

  const deleteCustomer = await apiRequest(
    app,
    "delete",
    `/api/users/${otherCustomer.user.id}`,
    { cookie: admin.cookie },
  );
  assert.equal(deleteCustomer.status, 200);
  assert.equal(await prisma.user.findUnique({ where: { id: otherCustomer.user.id } }), null);

  const deleteAgain = await apiRequest(
    app,
    "delete",
    `/api/users/${otherCustomer.user.id}`,
    { cookie: admin.cookie },
  );
  assert.equal(deleteAgain.status, 404);

  // Dernier Admin : ni rétrogradation ni suppression.
  const demoteLast = await apiRequest(
    app,
    "patch",
    `/api/users/${admin.user.id}/role`,
    { cookie: admin.cookie },
  ).send({ role: "CUSTOMER" });
  assert.equal(demoteLast.status, 409);
  assert.equal(demoteLast.body.error.code, "LAST_ADMIN");

  const deleteLast = await apiRequest(
    app,
    "delete",
    `/api/users/${admin.user.id}`,
    { cookie: admin.cookie },
  );
  assert.equal(deleteLast.status, 409);
  assert.equal(deleteLast.body.error.code, "LAST_ADMIN");

  // Avec un second Admin, la rétrogradation du premier est permise.
  const secondAdmin = await accountSession(app, "ADMIN");
  const demote = await apiRequest(
    app,
    "patch",
    `/api/users/${admin.user.id}/role`,
    { cookie: secondAdmin.cookie },
  ).send({ role: "CUSTOMER" });
  assert.equal(demote.status, 200);
  assert.equal(demote.body.data.role, "CUSTOMER");
});
