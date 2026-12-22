import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import {
  ConflictError,
  ForbiddenError,
  InsufficientStockError,
  InvalidOrderStatusError,
  ResourceNotFoundError,
  ValidationError,
} from "../../src/errors/domain-errors";
import { ApiError, isApiError } from "../../src/utils/api-response";
import {
  getPrismaErrorCode,
  isPrismaError,
  mapPrismaError,
} from "../../src/utils/prisma-errors";
import { formatZodIssues } from "../../src/utils/validation";
import "../setup/env";

test("ApiError : fabriques statiques et garde de type", () => {
  const cases: Array<[ApiError, number, string]> = [
    [ApiError.badRequest("BAD", "Bad input"), 400, "BAD"],
    [ApiError.unauthorized("AUTH", "Auth"), 401, "AUTH"],
    [ApiError.forbidden("NOPE", "Nope"), 403, "NOPE"],
    [ApiError.notFound("MISSING", "Missing"), 404, "MISSING"],
    [ApiError.conflict("DUP", "Dup"), 409, "DUP"],
    [ApiError.tooManyRequests("RATE_LIMITED", "Slow down"), 429, "RATE_LIMITED"],
    [ApiError.internal("OOPS", "Oops"), 500, "OOPS"],
    [ApiError.serviceUnavailable("SERVICE_UNAVAILABLE", "Later"), 503, "SERVICE_UNAVAILABLE"],
  ];

  for (const [error, status, code] of cases) {
    assert.equal(error.statusCode, status);
    assert.equal(error.code, code);
    assert.ok(error instanceof Error);
    assert.equal(isApiError(error), true);
  }

  const withDetails = ApiError.badRequest("BAD", "Bad", [{ path: "a", message: "x" }]);
  assert.deepEqual(withDetails.details, [{ path: "a", message: "x" }]);
  assert.equal(isApiError(new Error("plain")), false);
  assert.equal(isApiError("string"), false);
  assert.equal(isApiError(null), false);
});

test("Erreurs métier : statut, code et message par défaut", () => {
  const notFound = new ResourceNotFoundError("Product");
  assert.equal(notFound.statusCode, 404);
  assert.equal(notFound.code, "NOT_FOUND");
  assert.equal(notFound.message, "Product not found");

  const notFoundCustom = new ResourceNotFoundError("Order", "ORDER_NOT_FOUND");
  assert.equal(notFoundCustom.code, "ORDER_NOT_FOUND");

  const forbidden = new ForbiddenError();
  assert.equal(forbidden.statusCode, 403);
  assert.equal(forbidden.code, "FORBIDDEN");
  assert.equal(forbidden.message, "Insufficient permissions");

  const conflict = new ConflictError("EMAIL_TAKEN", "Email taken", { field: "email" });
  assert.equal(conflict.statusCode, 409);
  assert.equal(conflict.code, "EMAIL_TAKEN");
  assert.deepEqual(conflict.details, { field: "email" });

  const validation = new ValidationError("INVALID_INPUT", "Invalid input");
  assert.equal(validation.statusCode, 400);
  assert.equal(validation.code, "INVALID_INPUT");

  const stock = new InsufficientStockError([{ sku: "A", available: 0 }]);
  assert.equal(stock.statusCode, 409);
  assert.equal(stock.code, "INSUFFICIENT_STOCK");
  assert.equal(stock.message, "Insufficient stock");
  assert.deepEqual(stock.details, [{ sku: "A", available: 0 }]);

  const transition = new InvalidOrderStatusError();
  assert.equal(transition.statusCode, 409);
  assert.equal(transition.code, "INVALID_ORDER_STATUS");

  for (const error of [notFound, forbidden, conflict, validation, stock, transition]) {
    assert.ok(error instanceof ApiError);
    assert.equal(isApiError(error), true);
  }
});

test("getPrismaErrorCode et isPrismaError", () => {
  assert.equal(getPrismaErrorCode({ code: "P2002" }), "P2002");
  assert.equal(getPrismaErrorCode({ code: 42 }), null);
  assert.equal(getPrismaErrorCode(null), null);
  assert.equal(getPrismaErrorCode(undefined), null);
  assert.equal(getPrismaErrorCode(new Error("x")), null);
  assert.equal(isPrismaError({ code: "P2025" }, "P2002", "P2025"), true);
  assert.equal(isPrismaError({ code: "P2025" }, "P2002"), false);
  assert.equal(isPrismaError("not-prisma", "P2002"), false);
});

test("mapPrismaError : table de correspondance", () => {
  const p2002 = mapPrismaError({ code: "P2002" });
  assert.ok(p2002 instanceof ConflictError);
  assert.equal(p2002.statusCode, 409);
  assert.equal(p2002.code, "CONFLICT");
  assert.equal(p2002.message, "Resource already exists");

  const p2002Custom = mapPrismaError(
    { code: "P2002" },
    { conflictCode: "EMAIL_ALREADY_REGISTERED", conflictMessage: "Email taken" },
  );
  assert.ok(p2002Custom instanceof ConflictError);
  assert.equal(p2002Custom.code, "EMAIL_ALREADY_REGISTERED");
  assert.equal(p2002Custom.message, "Email taken");

  const p2003 = mapPrismaError({ code: "P2003" }) as ApiError;
  assert.equal(p2003.statusCode, 409);
  assert.equal(p2003.code, "RELATED_RESOURCE_CONFLICT");

  const p2025 = mapPrismaError({ code: "P2025" });
  assert.ok(p2025 instanceof ResourceNotFoundError);
  assert.equal(p2025.message, "Resource not found");

  const p2025Named = mapPrismaError({ code: "P2025" }, { notFoundResource: "Product" });
  assert.equal((p2025Named as ResourceNotFoundError).message, "Product not found");

  const p2034 = mapPrismaError({ code: "P2034" }) as ApiError;
  assert.equal(p2034.statusCode, 409);
  assert.equal(p2034.code, "TRANSACTION_CONFLICT");

  const p2000 = mapPrismaError({ code: "P2000" }) as ApiError;
  assert.equal(p2000.statusCode, 400);
  assert.equal(p2000.code, "INVALID_VALUE");

  for (const code of ["P1001", "P1002", "P1008", "P1017"]) {
    const mapped = mapPrismaError({ code }) as ApiError;
    assert.equal(mapped.statusCode, 503);
    assert.equal(mapped.code, "SERVICE_UNAVAILABLE");
  }

  const unknownPrisma = { code: "P9999" };
  assert.equal(mapPrismaError(unknownPrisma), unknownPrisma);

  const plain = new Error("not prisma");
  assert.equal(mapPrismaError(plain), plain);
});

test("formatZodIssues : chemin pointé et message", () => {
  const schema = z.object({
    items: z.array(z.object({ sku: z.string().min(1, "SKU required") })),
  });
  const result = schema.safeParse({ items: [{ sku: "" }] });
  assert.equal(result.success, false);
  if (result.success) return;

  const issues = formatZodIssues(result.error);
  assert.equal(issues.length, 1);
  assert.equal(issues[0]?.path, "items.0.sku");
  assert.equal(issues[0]?.message, "SKU required");
});
