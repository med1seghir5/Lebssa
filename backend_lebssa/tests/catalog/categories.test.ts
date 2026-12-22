import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { createApp } from "../../src/app";
import { prisma } from "../../src/config/database";
import {
  adminRequest,
  createCategoryRecord,
  createProductRecord,
  publicRequest,
  resetDatabase,
  sessionFor,
} from "./helpers";

const app = createApp();

beforeEach(resetDatabase);

after(async () => {
  await prisma.$disconnect();
});

test("GET /api/categories : catégories visibles triées par position puis nom", async () => {
  await createCategoryRecord({ name: "Zeta", slug: "zeta", position: 1 });
  await createCategoryRecord({ name: "Alpha", slug: "alpha", position: 1 });
  await createCategoryRecord({ name: "First", slug: "first", position: 0 });
  await createCategoryRecord({ name: "Hidden", slug: "hidden", position: 0, isVisible: false });

  const response = await publicRequest(app, "/api/categories");

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.deepEqual(
    response.body.data.map((category: { slug: string }) => category.slug),
    ["first", "alpha", "zeta"],
  );
});

test("GET /api/categories/:id : par slug ou UUID, catégorie cachée introuvable", async () => {
  const visible = await createCategoryRecord({ name: "Sweats", slug: "sweats", description: "Hauts" });
  const hidden = await createCategoryRecord({ name: "Cachée", slug: "cachee", isVisible: false });

  const bySlug = await publicRequest(app, "/api/categories/sweats");
  assert.equal(bySlug.status, 200);
  assert.equal(bySlug.body.data.id, visible.id);
  assert.equal(bySlug.body.data.description, "Hauts");

  const byId = await publicRequest(app, `/api/categories/${visible.id}`);
  assert.equal(byId.status, 200);
  assert.equal(byId.body.data.slug, "sweats");

  const hiddenResponse = await publicRequest(app, "/api/categories/cachee");
  assert.equal(hiddenResponse.status, 404);
  assert.equal(hiddenResponse.body.error.code, "CATEGORY_NOT_FOUND");

  const hiddenById = await publicRequest(app, `/api/categories/${hidden.id}`);
  assert.equal(hiddenById.status, 404);

  const unknown = await publicRequest(app, "/api/categories/unknown-slug");
  assert.equal(unknown.status, 404);
});

test("POST /api/categories : réservé ADMIN, slug généré, valeurs par défaut, doublon 409", async () => {
  const anonymous = await adminRequest(
    app,
    "post",
    "/api/categories",
  ).send({ name: "Vestes" });
  assert.equal(anonymous.status, 401);

  const customerCookie = await sessionFor(app, "CUSTOMER");
  const forbidden = await adminRequest(app, "post", "/api/categories", customerCookie).send({
    name: "Vestes",
  });
  assert.equal(forbidden.status, 403);

  const driverCookie = await sessionFor(app, "DELIVERY_DRIVER");
  const driverForbidden = await adminRequest(app, "post", "/api/categories", driverCookie).send({
    name: "Vestes",
  });
  assert.equal(driverForbidden.status, 403);

  const adminCookie = await sessionFor(app, "ADMIN");
  const created = await adminRequest(app, "post", "/api/categories", adminCookie).send({
    name: "Vestes en jean",
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.slug, "vestes-en-jean");
  assert.equal(created.body.data.isVisible, true);
  assert.equal(created.body.data.position, 0);

  const duplicate = await adminRequest(app, "post", "/api/categories", adminCookie).send({
    name: "Vestes bis",
    slug: "vestes-en-jean",
  });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.error.code, "CATEGORY_SLUG_TAKEN");
});

test("POST /api/categories : validation stricte et parent inexistant", async () => {
  const adminCookie = await sessionFor(app, "ADMIN");

  const unknownField = await adminRequest(app, "post", "/api/categories", adminCookie).send({
    name: "Vestes",
    extra: true,
  });
  assert.equal(unknownField.status, 400);
  assert.equal(unknownField.body.error.code, "VALIDATION_ERROR");

  const invalidSlug = await adminRequest(app, "post", "/api/categories", adminCookie).send({
    name: "Vestes",
    slug: "Not A Slug",
  });
  assert.equal(invalidSlug.status, 400);

  const missingParent = await adminRequest(app, "post", "/api/categories", adminCookie).send({
    name: "Vestes",
    parentId: "6b7c5e0a-1c1c-4e9c-9a43-58e2f2a0d111",
  });
  assert.equal(missingParent.status, 400);
  assert.equal(missingParent.body.error.code, "PARENT_NOT_FOUND");

  const withParent = await createCategoryRecord({ name: "Hauts", slug: "hauts" });
  const child = await adminRequest(app, "post", "/api/categories", adminCookie).send({
    name: "Sweats",
    parentId: withParent.id,
    position: 2,
  });
  assert.equal(child.status, 201);
  assert.equal(child.body.data.parentId, withParent.id);
  assert.equal(child.body.data.position, 2);
});

test("PATCH /api/categories/:id : mise à jour, cycle refusé, introuvable 404", async () => {
  const adminCookie = await sessionFor(app, "ADMIN");
  const root = await createCategoryRecord({ name: "Root", slug: "root" });
  const child = await createCategoryRecord({ name: "Child", slug: "child", parentId: root.id });

  const updated = await adminRequest(app, "patch", `/api/categories/${child.id}`, adminCookie).send({
    name: "Child renamed",
    isVisible: false,
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.name, "Child renamed");
  assert.equal(updated.body.data.isVisible, false);

  const self = await adminRequest(app, "patch", `/api/categories/${root.id}`, adminCookie).send({
    parentId: root.id,
  });
  assert.equal(self.status, 400);
  assert.equal(self.body.error.code, "CATEGORY_CYCLE");

  const cycle = await adminRequest(app, "patch", `/api/categories/${root.id}`, adminCookie).send({
    parentId: child.id,
  });
  assert.equal(cycle.status, 400);
  assert.equal(cycle.body.error.code, "CATEGORY_CYCLE");

  const emptyBody = await adminRequest(app, "patch", `/api/categories/${root.id}`, adminCookie).send({});
  assert.equal(emptyBody.status, 400);

  const missing = await adminRequest(
    app,
    "patch",
    "/api/categories/6b7c5e0a-1c1c-4e9c-9a43-58e2f2a0d111",
    adminCookie,
  ).send({ name: "Nope" });
  assert.equal(missing.status, 404);

  const invalidId = await adminRequest(app, "patch", "/api/categories/not-a-uuid", adminCookie).send({
    name: "Nope",
  });
  assert.equal(invalidId.status, 400);
});

test("lecture Admin : `includeHidden` et accès aux catégories masquées réservés à l'Admin", async () => {
  await createCategoryRecord({ name: "Visible", slug: "visible" });
  await createCategoryRecord({ name: "Masquée", slug: "masquee", isVisible: false });

  const adminCookie = await sessionFor(app, "ADMIN");
  const customerCookie = await sessionFor(app, "CUSTOMER");

  const adminList = await publicRequest(app, "/api/categories?includeHidden=true", adminCookie);
  assert.equal(adminList.status, 200);
  assert.equal(adminList.body.data.length, 2);

  const adminDefault = await publicRequest(app, "/api/categories?includeHidden=true");
  assert.equal(adminDefault.body.data.length, 1);

  const customerList = await publicRequest(app, "/api/categories?includeHidden=true", customerCookie);
  assert.equal(customerList.body.data.length, 1);

  const adminHidden = await publicRequest(app, "/api/categories/masquee", adminCookie);
  assert.equal(adminHidden.status, 200);
  assert.equal(adminHidden.body.data.slug, "masquee");

  const anonymousHidden = await publicRequest(app, "/api/categories/masquee");
  assert.equal(anonymousHidden.status, 404);

  const badFlag = await publicRequest(app, "/api/categories?includeHidden=maybe", adminCookie);
  assert.equal(badFlag.status, 400);
});

test("DELETE /api/categories/:id : suppression, catégorie utilisée par un article refusée", async () => {
  const adminCookie = await sessionFor(app, "ADMIN");
  const empty = await createCategoryRecord({ name: "Vide", slug: "vide" });
  const used = await createCategoryRecord({ name: "Utilisée", slug: "utilisee" });
  await createProductRecord(used.id, { name: "Sweat", slug: "sweat" });

  const customerCookie = await sessionFor(app, "CUSTOMER");
  const forbidden = await adminRequest(app, "delete", `/api/categories/${empty.id}`, customerCookie);
  assert.equal(forbidden.status, 403);

  const usedResponse = await adminRequest(app, "delete", `/api/categories/${used.id}`, adminCookie);
  assert.equal(usedResponse.status, 409);

  const deleted = await adminRequest(app, "delete", `/api/categories/${empty.id}`, adminCookie);
  assert.equal(deleted.status, 200);
  assert.equal(await prisma.category.findUnique({ where: { id: empty.id } }), null);

  const missing = await adminRequest(app, "delete", `/api/categories/${empty.id}`, adminCookie);
  assert.equal(missing.status, 404);
});
