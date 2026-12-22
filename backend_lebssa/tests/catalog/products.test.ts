import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { createApp } from "../../src/app";
import { prisma } from "../../src/config/database";
import { captureCloudinary } from "../setup/cloudinary";
import {
  TINY_PNG,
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

test("GET /api/products : PUBLISHED seulement, pagination et catégorie", async () => {
  const sweats = await createCategoryRecord({ name: "Sweats", slug: "sweats" });
  const tees = await createCategoryRecord({ name: "Tees", slug: "tees" });

  const first = await createProductRecord(sweats.id, {
    name: "Sweat ecru",
    slug: "sweat-ecru",
    price: "199.90",
    createdAt: new Date("2026-01-01T00:00:00Z"),
  });
  await createProductRecord(sweats.id, {
    name: "Sweat noir",
    slug: "sweat-noir",
    price: "249.00",
    createdAt: new Date("2026-02-01T00:00:00Z"),
  });
  await createProductRecord(tees.id, {
    name: "Tee ecru",
    slug: "tee-ecru",
    price: "99.00",
    createdAt: new Date("2026-03-01T00:00:00Z"),
  });
  await createProductRecord(sweats.id, { name: "Brouillon", slug: "brouillon", status: "DRAFT" });

  await prisma.productVariant.create({
    data: { productId: first.id, size: "M", color: "Écru", stock: 8, sku: "SW-ECRU-M" },
  });
  await prisma.productImage.create({
    data: {
      productId: first.id,
      url: "https://res.cloudinary.com/demo/image/upload/a.png",
      cloudinaryPublicId: "a",
      position: 2,
      alt: "Seconde",
    },
  });
  await prisma.productImage.create({
    data: {
      productId: first.id,
      url: "https://res.cloudinary.com/demo/image/upload/b.png",
      cloudinaryPublicId: "b",
      position: 1,
    },
  });

  const all = await publicRequest(app, "/api/products?pageSize=2&page=1&sort=newest");

  assert.equal(all.status, 200);
  assert.equal(all.body.data.total, 3);
  assert.equal(all.body.data.totalPages, 2);
  assert.equal(all.body.data.items.length, 2);
  assert.deepEqual(
    all.body.data.items.map((item: { slug: string }) => item.slug),
    ["tee-ecru", "sweat-noir"],
  );

  const detail = await publicRequest(app, "/api/products/sweat-ecru");
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.price, "199.90");
  assert.equal(detail.body.data.category.slug, "sweats");
  assert.deepEqual(
    detail.body.data.images.map((image: { position: number }) => image.position),
    [1, 2],
  );
  assert.equal(detail.body.data.variants.length, 1);
  assert.equal(detail.body.data.variants[0].sku, "SW-ECRU-M");
  assert.equal(typeof detail.body.data.createdAt, "string");

  const bySlugFilter = await publicRequest(app, "/api/products?category=tees");
  assert.equal(bySlugFilter.body.data.total, 1);
  assert.equal(bySlugFilter.body.data.items[0].slug, "tee-ecru");

  const byIdFilter = await publicRequest(app, `/api/products?category=${sweats.id}`);
  assert.equal(byIdFilter.body.data.total, 2);

  const unknownCategory = await publicRequest(app, "/api/products?category=inconnue");
  assert.equal(unknownCategory.body.data.total, 0);

  const search = await publicRequest(app, "/api/products?search=NOIR");
  assert.deepEqual(
    search.body.data.items.map((item: { slug: string }) => item.slug),
    ["sweat-noir"],
  );

  const priceAsc = await publicRequest(app, "/api/products?sort=price-asc");
  assert.deepEqual(
    priceAsc.body.data.items.map((item: { slug: string }) => item.slug),
    ["tee-ecru", "sweat-ecru", "sweat-noir"],
  );

  const nameAsc = await publicRequest(app, "/api/products?sort=name-asc");
  assert.deepEqual(
    nameAsc.body.data.items.map((item: { name: string }) => item.name),
    ["Sweat ecru", "Sweat noir", "Tee ecru"],
  );

  const draft = await publicRequest(app, "/api/products/brouillon");
  assert.equal(draft.status, 404);
  assert.equal(draft.body.error.code, "PRODUCT_NOT_FOUND");

  const byId = await publicRequest(app, `/api/products/${first.id}`);
  assert.equal(byId.status, 200);
  assert.equal(byId.body.data.id, first.id);

  const badSort = await publicRequest(app, "/api/products?sort=random");
  assert.equal(badSort.status, 400);
});

test("lecture Admin : `?status=` et accès aux brouillons réservés à l'Admin", async () => {
  const category = await createCategoryRecord({ name: "Sweats", slug: "sweats-admin" });
  const published = await createProductRecord(category.id, {
    name: "Publié",
    slug: "publie",
    status: "PUBLISHED",
  });
  const draft = await createProductRecord(category.id, {
    name: "Brouillon",
    slug: "brouillon-admin",
    status: "DRAFT",
  });
  await createProductRecord(category.id, { name: "Archivé", slug: "archive", status: "ARCHIVED" });

  const adminCookie = await sessionFor(app, "ADMIN");
  const customerCookie = await sessionFor(app, "CUSTOMER");

  const adminAll = await publicRequest(app, "/api/products?status=all", adminCookie);
  assert.equal(adminAll.body.data.total, 3);

  const adminDrafts = await publicRequest(app, "/api/products?status=DRAFT", adminCookie);
  assert.equal(adminDrafts.body.data.total, 1);
  assert.equal(adminDrafts.body.data.items[0].slug, "brouillon-admin");

  const anonymousAll = await publicRequest(app, "/api/products?status=all");
  assert.equal(anonymousAll.body.data.total, 1);
  assert.equal(anonymousAll.body.data.items[0].slug, "publie");

  const customerAll = await publicRequest(app, "/api/products?status=all", customerCookie);
  assert.equal(customerAll.body.data.total, 1);

  const adminDraftDetail = await publicRequest(app, `/api/products/${draft.id}`, adminCookie);
  assert.equal(adminDraftDetail.status, 200);
  assert.equal(adminDraftDetail.body.data.status, "DRAFT");

  const anonymousDraftDetail = await publicRequest(app, `/api/products/${draft.id}`);
  assert.equal(anonymousDraftDetail.status, 404);

  const adminPublished = await publicRequest(app, "/api/products/publie", adminCookie);
  assert.equal(adminPublished.body.data.id, published.id);

  const badStatus = await publicRequest(app, "/api/products?status=INCONNU", adminCookie);
  assert.equal(badStatus.status, 400);
});

test("POST /api/products : réservé ADMIN, slug généré, variantes, conflits 409", async () => {
  const category = await createCategoryRecord({ name: "Sweats", slug: "sweats" });

  const anonymous = await adminRequest(app, "post", "/api/products").send({});
  assert.equal(anonymous.status, 401);

  const customerCookie = await sessionFor(app, "CUSTOMER");
  const forbidden = await adminRequest(app, "post", "/api/products", customerCookie).send({});
  assert.equal(forbidden.status, 403);

  const adminCookie = await sessionFor(app, "ADMIN");
  const created = await adminRequest(app, "post", "/api/products", adminCookie).send({
    name: "Sweat à capuche écru",
    description: "Coton écru",
    price: "299",
    categoryId: category.id,
    status: "PUBLISHED",
    variants: [
      { size: "M", color: "Écru", sku: "HD-ECRU-M", stock: 5 },
      { size: "L", color: "Écru" },
    ],
  });

  assert.equal(created.status, 201);
  assert.equal(created.body.data.slug, "sweat-a-capuche-ecru");
  assert.equal(created.body.data.price, "299.00");
  assert.equal(created.body.data.variants.length, 2);
  const medium = created.body.data.variants.find((variant: { size: string }) => variant.size === "M");
  assert.equal(medium.stock, 5);
  assert.equal(medium.isActive, true);

  const duplicateSlug = await adminRequest(app, "post", "/api/products", adminCookie).send({
    name: "Autre nom",
    slug: "sweat-a-capuche-ecru",
    price: "10.00",
    categoryId: category.id,
  });
  assert.equal(duplicateSlug.status, 409);
  assert.equal(duplicateSlug.body.error.code, "PRODUCT_SLUG_TAKEN");

  const duplicateSku = await adminRequest(app, "post", "/api/products", adminCookie).send({
    name: "Autre sweat",
    price: "10.00",
    categoryId: category.id,
    variants: [{ size: "S", color: "Noir", sku: "HD-ECRU-M" }],
  });
  assert.equal(duplicateSku.status, 409);
  assert.equal(duplicateSku.body.error.code, "PRODUCT_SKU_TAKEN");

  const duplicateVariant = await adminRequest(app, "post", "/api/products", adminCookie).send({
    name: "Encore un sweat",
    price: "10.00",
    categoryId: category.id,
    variants: [
      { size: "M", color: "Noir" },
      { size: "M", color: "Noir" },
    ],
  });
  assert.equal(duplicateVariant.status, 409);
  assert.equal(duplicateVariant.body.error.code, "VARIANT_EXISTS");

  const missingCategory = await adminRequest(app, "post", "/api/products", adminCookie).send({
    name: "Sans catégorie",
    price: "10.00",
    categoryId: "6b7c5e0a-1c1c-4e9c-9a43-58e2f2a0d111",
  });
  assert.equal(missingCategory.status, 400);
  assert.equal(missingCategory.body.error.code, "CATEGORY_NOT_FOUND");

  const floatPrice = await adminRequest(app, "post", "/api/products", adminCookie).send({
    name: "Prix flottant",
    price: 10.5,
    categoryId: category.id,
  });
  assert.equal(floatPrice.status, 400);
  assert.equal(floatPrice.body.error.code, "VALIDATION_ERROR");

  const unknownField = await adminRequest(app, "post", "/api/products", adminCookie).send({
    name: "Champ inconnu",
    price: "10.00",
    categoryId: category.id,
    extra: 1,
  });
  assert.equal(unknownField.status, 400);

  const stored = await prisma.product.findUniqueOrThrow({
    where: { slug: "sweat-a-capuche-ecru" },
    include: { variants: true },
  });
  assert.equal(stored.status, "PUBLISHED");
  assert.equal(stored.variants.length, 2);
});

test("PATCH et DELETE /api/products/:id : mise à jour, suppression, image Cloudinary", async () => {
  const category = await createCategoryRecord({ name: "Sweats", slug: "sweats" });
  const otherCategory = await createCategoryRecord({ name: "Vestes", slug: "vestes" });
  const product = await createProductRecord(category.id, {
    name: "Sweat",
    slug: "sweat",
    status: "DRAFT",
    price: "100.00",
  });
  await prisma.productImage.create({
    data: { productId: product.id, url: "https://res.cloudinary.com/x/a.png", cloudinaryPublicId: "pub-a" },
  });

  const adminCookie = await sessionFor(app, "ADMIN");
  const cloudinary = captureCloudinary();
  try {
    const updated = await adminRequest(
      app,
      "patch",
      `/api/products/${product.id}`,
      adminCookie,
    ).send({ price: "149.50", status: "PUBLISHED", categoryId: otherCategory.id });

    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.price, "149.50");
    assert.equal(updated.body.data.status, "PUBLISHED");
    assert.equal(updated.body.data.category.slug, "vestes");

    const missingCategory = await adminRequest(
      app,
      "patch",
      `/api/products/${product.id}`,
      adminCookie,
    ).send({ categoryId: "6b7c5e0a-1c1c-4e9c-9a43-58e2f2a0d111" });
    assert.equal(missingCategory.status, 400);

    const emptyBody = await adminRequest(
      app,
      "patch",
      `/api/products/${product.id}`,
      adminCookie,
    ).send({});
    assert.equal(emptyBody.status, 400);

    const missing = await adminRequest(
      app,
      "patch",
      "/api/products/6b7c5e0a-1c1c-4e9c-9a43-58e2f2a0d111",
      adminCookie,
    ).send({ name: "Nope" });
    assert.equal(missing.status, 404);

    const driverCookie = await sessionFor(app, "DELIVERY_DRIVER");
    const forbidden = await adminRequest(
      app,
      "delete",
      `/api/products/${product.id}`,
      driverCookie,
    );
    assert.equal(forbidden.status, 403);

    const deleted = await adminRequest(app, "delete", `/api/products/${product.id}`, adminCookie);
    assert.equal(deleted.status, 200);
    assert.equal(await prisma.product.findUnique({ where: { id: product.id } }), null);
    assert.deepEqual(cloudinary.destroyed, ["pub-a"]);
  } finally {
    cloudinary.restore();
  }
});

test("POST /api/products/:id/images : upload Cloudinary multipart, suppression, erreurs", async () => {
  const category = await createCategoryRecord({ name: "Sweats", slug: "sweats" });
  const product = await createProductRecord(category.id, { name: "Sweat", slug: "sweat" });
  const adminCookie = await sessionFor(app, "ADMIN");

  const anonymous = await adminRequest(app, "post", `/api/products/${product.id}/images`)
    .attach("images", TINY_PNG, { filename: "a.png", contentType: "image/png" });
  assert.equal(anonymous.status, 401);

  const customerCookie = await sessionFor(app, "CUSTOMER");
  const forbidden = await adminRequest(
    app,
    "post",
    `/api/products/${product.id}/images`,
    customerCookie,
  ).attach("images", TINY_PNG, { filename: "a.png", contentType: "image/png" });
  assert.equal(forbidden.status, 403);

  const cloudinary = captureCloudinary();
  try {
    const uploaded = await adminRequest(app, "post", `/api/products/${product.id}/images`, adminCookie)
      .attach("images", TINY_PNG, { filename: "a.png", contentType: "image/png" })
      .attach("images", TINY_PNG, { filename: "b.jpg", contentType: "image/jpeg" });

    assert.equal(uploaded.status, 201);
    assert.equal(uploaded.body.data.images.length, 2);
    assert.deepEqual(
      uploaded.body.data.images.map((image: { position: number }) => image.position),
      [0, 1],
    );
    assert.match(uploaded.body.data.images[0].url, /^https:\/\/res\.cloudinary\.com\//);
    assert.equal(cloudinary.uploads.length, 2);
    assert.match(cloudinary.uploads[0]?.dataUri ?? "", /^data:image\/png;base64,/);

    const imageId = uploaded.body.data.images[0].id;
    const removed = await adminRequest(
      app,
      "delete",
      `/api/products/${product.id}/images/${imageId}`,
      adminCookie,
    );
    assert.equal(removed.status, 200);
    assert.equal(removed.body.data.images.length, 1);
    assert.equal(await prisma.productImage.findUnique({ where: { id: imageId } }), null);
    assert.deepEqual(cloudinary.destroyed, ["cloudinary-public-1"]);

    const missingImage = await adminRequest(
      app,
      "delete",
      `/api/products/${product.id}/images/6b7c5e0a-1c1c-4e9c-9a43-58e2f2a0d111`,
      adminCookie,
    );
    assert.equal(missingImage.status, 404);

    const noFiles = await adminRequest(
      app,
      "post",
      `/api/products/${product.id}/images`,
      adminCookie,
    ).field("other", "value");
    assert.equal(noFiles.status, 400);
    assert.equal(noFiles.body.error.code, "NO_IMAGES");

    const wrongType = await adminRequest(
      app,
      "post",
      `/api/products/${product.id}/images`,
      adminCookie,
    ).attach("images", Buffer.from("hello"), { filename: "a.txt", contentType: "text/plain" });
    assert.equal(wrongType.status, 400);
    assert.equal(wrongType.body.error.code, "UNSUPPORTED_IMAGE_TYPE");

    const missingProduct = await adminRequest(
      app,
      "post",
      "/api/products/6b7c5e0a-1c1c-4e9c-9a43-58e2f2a0d111/images",
      adminCookie,
    ).attach("images", TINY_PNG, { filename: "a.png", contentType: "image/png" });
    assert.equal(missingProduct.status, 404);
  } finally {
    cloudinary.restore();
  }
});

test("POST /api/products/:id/images : échec Cloudinary → 503 et aucune ligne créée", async () => {
  const category = await createCategoryRecord({ name: "Sweats", slug: "sweats" });
  const product = await createProductRecord(category.id, { name: "Sweat", slug: "sweat" });
  const adminCookie = await sessionFor(app, "ADMIN");

  const cloudinary = captureCloudinary({ failUpload: true });
  try {
    const response = await adminRequest(
      app,
      "post",
      `/api/products/${product.id}/images`,
      adminCookie,
    ).attach("images", TINY_PNG, { filename: "a.png", contentType: "image/png" });

    assert.equal(response.status, 503);
    assert.equal(response.body.error.code, "IMAGE_UPLOAD_FAILED");
    assert.equal(await prisma.productImage.count(), 0);
  } finally {
    cloudinary.restore();
  }
});
