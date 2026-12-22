import assert from "node:assert/strict";
import { test } from "node:test";
import express, { type NextFunction, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import request from "supertest";
import { z } from "zod";
import { errorHandler, notFoundHandler } from "../../src/middlewares/error-handler";
import { rateLimitHandler } from "../../src/middlewares/rate-limit-handler";
import { ApiError } from "../../src/utils/api-response";
import "../setup/env";

function createTestApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: "100b" }));

  app.get("/api/conflict", () => {
    throw ApiError.conflict("DUP", "Duplicate resource", { field: "email" });
  });

  app.get("/api/async-forbidden", async () => {
    throw ApiError.forbidden("FORBIDDEN", "Insufficient permissions");
  });

  app.get("/api/zod", () => {
    z.object({ email: z.email("Invalid email address") }).parse({ email: "nope" });
  });

  app.get("/api/prisma", () => {
    throw Object.assign(new Error("Unique constraint failed on the fields: (`email`)"), {
      code: "P2002",
    });
  });

  app.get("/api/boom", () => {
    throw new Error("boom detail");
  });

  app.post("/api/echo", (_req, res) => {
    res.json({ ok: true });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

const app = createTestApp();

test("handler : ApiError et rejets async Express 5", async () => {
  const conflict = await request(app).get("/api/conflict");
  assert.equal(conflict.status, 409);
  assert.deepEqual(conflict.body, {
    success: false,
    error: { code: "DUP", message: "Duplicate resource", details: { field: "email" } },
  });

  const forbidden = await request(app).get("/api/async-forbidden");
  assert.equal(forbidden.status, 403);
  assert.equal(forbidden.body.success, false);
  assert.equal(forbidden.body.error.code, "FORBIDDEN");
});

test("handler : ZodError, erreur Prisma, erreur inconnue et route inconnue", async () => {
  const zod = await request(app).get("/api/zod");
  assert.equal(zod.status, 400);
  assert.equal(zod.body.error.code, "VALIDATION_ERROR");
  assert.deepEqual(zod.body.error.details, [{ path: "email", message: "Invalid email address" }]);

  const prisma = await request(app).get("/api/prisma");
  assert.equal(prisma.status, 409);
  assert.equal(prisma.body.error.code, "CONFLICT");
  const prismaBody = JSON.stringify(prisma.body);
  assert.equal(prismaBody.includes("Unique constraint"), false);
  assert.equal(prismaBody.includes("(`email`)"), false);

  const boom = await request(app).get("/api/boom");
  assert.equal(boom.status, 500);
  assert.equal(boom.body.error.code, "INTERNAL_ERROR");
  // NODE_ENV=test → message visible ; jamais de stack dans le corps.
  assert.equal(boom.body.error.message, "boom detail");
  assert.equal(JSON.stringify(boom.body).includes("stack"), false);

  const unknown = await request(app).get("/api/unknown-route");
  assert.equal(unknown.status, 404);
  assert.equal(unknown.body.error.code, "NOT_FOUND");
});

test("handler : payload trop volumineux, JSON mal formé, charset non supporté", async () => {
  const tooLarge = await request(app)
    .post("/api/echo")
    .set("Content-Type", "application/json")
    .send(JSON.stringify({ data: "x".repeat(200) }));
  assert.equal(tooLarge.status, 413);
  assert.equal(tooLarge.body.error.code, "PAYLOAD_TOO_LARGE");

  const malformed = await request(app)
    .post("/api/echo")
    .set("Content-Type", "application/json")
    .send("{bad");
  assert.equal(malformed.status, 400);
  assert.equal(malformed.body.error.code, "INVALID_JSON");

  const charset = await request(app)
    .post("/api/echo")
    .set("Content-Type", "application/json; charset=iso-8859-1")
    .send("{}");
  assert.equal(charset.status, 415);
  assert.equal(charset.body.error.code, "UNSUPPORTED_MEDIA_TYPE");
});

test("handler : le limiteur de débit renvoie l'enveloppe JSON 429", async () => {
  const limitedApp = express();
  limitedApp.use(
    "/api",
    rateLimit({
      windowMs: 60_000,
      limit: 1,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      handler: rateLimitHandler,
    }),
  );
  limitedApp.get("/api/ping", (_req, res) => {
    res.json({ ok: true });
  });

  const first = await request(limitedApp).get("/api/ping");
  assert.equal(first.status, 200);

  const second = await request(limitedApp).get("/api/ping");
  assert.equal(second.status, 429);
  assert.deepEqual(second.body, {
    success: false,
    error: { code: "RATE_LIMITED", message: "Too many requests, please try again later" },
  });
});

test("handler : en-têtes déjà envoyés → délégation à Express", () => {
  const error = new Error("late failure");
  let delegated: unknown;
  const res = { headersSent: true } as unknown as Response;
  const req = {} as unknown as Request;
  const next = ((nextError?: unknown) => {
    delegated = nextError;
  }) as unknown as NextFunction;

  errorHandler(error, req, res, next);
  assert.equal(delegated, error);
});
