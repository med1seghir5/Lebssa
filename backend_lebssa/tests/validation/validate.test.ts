import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import request from "supertest";
import { z } from "zod";
import { errorHandler, mapErrorToResponse } from "../../src/middlewares/error-handler";
import { getValidated, validate } from "../../src/middlewares/validate";
import { paginationQuerySchema } from "../../src/utils/pagination";
import { boolQuerySchema, emptyToUndefined, idParamSchema, searchQuerySchema } from "../../src/utils/validation";
import "../setup/env";

let controllerCalls = 0;

const createItemSchema = z.strictObject({
  name: z.string().trim().min(2),
  email: z
    .string()
    .trim()
    .transform((value) => value.toLowerCase())
    .pipe(z.email()),
});

const listQuerySchema = paginationQuerySchema.extend({
  search: searchQuerySchema,
  inStock: emptyToUndefined(boolQuerySchema),
});

const signatureSchema = z.object({ "x-signature": z.string().min(1) });

const app = express();
app.use(express.json({ limit: "10kb" }));

app.post(
  "/api/items",
  validate({ body: createItemSchema }),
  (req, res) => {
    controllerCalls += 1;
    res.json({
      body: getValidated<z.infer<typeof createItemSchema>>(res, "body"),
      rawBody: req.body,
    });
  },
);

app.post(
  "/api/combo",
  validate({ body: createItemSchema, query: paginationQuerySchema }),
  (_req, res) => {
    controllerCalls += 1;
    res.json({ ok: true });
  },
);

app.get(
  "/api/items",
  validate({ query: listQuerySchema }),
  (req, res) => {
    controllerCalls += 1;
    const query = getValidated<z.infer<typeof listQuerySchema>>(res, "query");
    res.json({ query, rawQuery: req.query });
  },
);

app.get(
  "/api/items/:id",
  validate({ params: idParamSchema }),
  (req, res) => {
    controllerCalls += 1;
    res.json({
      params: getValidated<{ id: string }>(res, "params"),
      rawParams: req.params,
    });
  },
);

app.post(
  "/api/webhook",
  validate({ headers: signatureSchema }),
  (_req, res) => {
    controllerCalls += 1;
    res.json({ headers: getValidated<z.infer<typeof signatureSchema>>(res, "headers") });
  },
);

app.get("/api/no-validate", (_req, res) => {
  const body = getValidated<unknown>(res, "body");
  res.json({ body });
});

app.use(errorHandler);

test("body : données parsées remplacées et disponibles via getValidated", async () => {
  controllerCalls = 0;
  const response = await request(app)
    .post("/api/items")
    .send({ name: "  Tee  ", email: "  Foo@Bar.com " });

  assert.equal(response.status, 200);
  assert.equal(controllerCalls, 1);
  assert.deepEqual(response.body.body, { name: "Tee", email: "foo@bar.com" });
  assert.deepEqual(response.body.rawBody, { name: "Tee", email: "foo@bar.com" });
});

test("body : clés inconnues refusées (strict), corps manquant ou tableau refusés", async () => {
  controllerCalls = 0;

  const unknownKey = await request(app)
    .post("/api/items")
    .send({ name: "Tee", email: "a@b.co", role: "ADMIN" });
  assert.equal(unknownKey.status, 400);
  assert.equal(unknownKey.body.error.code, "VALIDATION_ERROR");
  assert.equal(unknownKey.body.error.message, "Invalid request body");
  assert.equal(unknownKey.body.error.details[0].path, "");
  assert.match(unknownKey.body.error.details[0].message, /Unrecognized key/);

  const missingBody = await request(app).post("/api/items");
  assert.equal(missingBody.status, 400);
  assert.equal(missingBody.body.error.code, "VALIDATION_ERROR");

  const arrayBody = await request(app).post("/api/items").send([1, 2]);
  assert.equal(arrayBody.status, 400);
  assert.equal(arrayBody.body.error.code, "VALIDATION_ERROR");

  assert.equal(controllerCalls, 0);
});

test("query : coercition, défauts, clés inconnues retirées, req.query non muté", async () => {
  controllerCalls = 0;
  const response = await request(app).get(
    "/api/items?page=2&pageSize=5&search=%20shirt%20&inStock=true&utm_source=newsletter",
  );

  assert.equal(response.status, 200);
  assert.equal(controllerCalls, 1);
  assert.deepEqual(response.body.query, {
    page: 2,
    pageSize: 5,
    search: "shirt",
    inStock: true,
  });
  assert.equal(response.body.rawQuery.page, "2");
  assert.equal(response.body.rawQuery.utm_source, "newsletter");
  assert.equal(response.body.rawQuery.inStock, "true");

  const defaults = await request(app).get("/api/items?search=&inStock=");
  assert.equal(defaults.status, 200);
  assert.equal(defaults.body.query.page, 1);
  assert.equal(defaults.body.query.pageSize, 20);
  assert.equal(defaults.body.query.search, undefined);
  assert.equal(defaults.body.query.inStock, undefined);
});

test("query : valeur invalide → 400, contrôleur non appelé", async () => {
  controllerCalls = 0;
  const response = await request(app).get("/api/items?page=0");
  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, "VALIDATION_ERROR");
  assert.equal(response.body.error.message, "Invalid request query");
  assert.equal(response.body.error.details[0].path, "page");
  assert.equal(controllerCalls, 0);
});

test("params : UUID validé et remplacé (Express 5)", async () => {
  controllerCalls = 0;
  const id = "3f1c2f9e-6a1b-4c5e-9d7a-2b3c4d5e6f70";

  const valid = await request(app).get(`/api/items/${id}`);
  assert.equal(valid.status, 200);
  assert.deepEqual(valid.body.params, { id });
  assert.deepEqual(valid.body.rawParams, { id });

  const invalid = await request(app).get("/api/items/123");
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.error.message, "Invalid request params");
  assert.equal(invalid.body.error.details[0].path, "id");
  assert.equal(controllerCalls, 1);
});

test("headers : en-tête validé, autres en-têtes ignorés, req.headers non muté", async () => {
  controllerCalls = 0;
  const valid = await request(app).post("/api/webhook").set("X-Signature", "abc123");
  assert.equal(valid.status, 200);
  assert.deepEqual(valid.body.headers, { "x-signature": "abc123" });
  assert.equal(controllerCalls, 1);

  const invalid = await request(app).post("/api/webhook");
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.error.message, "Invalid request headers");
  assert.equal(invalid.body.error.details[0].path, "x-signature");
  assert.equal(controllerCalls, 1);
});

test("getValidated sans validate → 500 VALIDATION_MISSING", async () => {
  const response = await request(app).get("/api/no-validate");
  assert.equal(response.status, 500);
  assert.equal(response.body.error.code, "VALIDATION_MISSING");
});

test("les détails d'échec sont identiques à ceux du gestionnaire d'erreurs", async () => {
  const parsed = createItemSchema.safeParse({ name: "Tee", email: "nope" });
  assert.equal(parsed.success, false);
  if (parsed.success) return;

  const expectedDetails = mapErrorToResponse(parsed.error, { production: true }).details;

  const response = await request(app).post("/api/items").send({ name: "Tee", email: "nope" });
  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, "VALIDATION_ERROR");
  assert.deepEqual(response.body.error.details, expectedDetails);
});

test("ordre de validation : body avant query", async () => {
  controllerCalls = 0;

  const bothInvalid = await request(app).post("/api/combo?page=0").send({ name: "x" });
  assert.equal(bothInvalid.status, 400);
  assert.equal(bothInvalid.body.error.message, "Invalid request body");

  const onlyQueryInvalid = await request(app)
    .post("/api/combo?page=0")
    .send({ name: "Tee", email: "a@b.co" });
  assert.equal(onlyQueryInvalid.status, 400);
  assert.equal(onlyQueryInvalid.body.error.message, "Invalid request query");

  const valid = await request(app)
    .post("/api/combo?page=2")
    .send({ name: "Tee", email: "a@b.co" });
  assert.equal(valid.status, 200);
  assert.equal(controllerCalls, 1);
});
