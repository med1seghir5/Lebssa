import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import { InsufficientStockError, ResourceNotFoundError } from "../../src/errors/domain-errors";
import { mapErrorToResponse } from "../../src/middlewares/error-handler";
import { ApiError } from "../../src/utils/api-response";
import "../setup/env";

function errorWithType(type: string): Error {
  return Object.assign(new Error(type), { type });
}

test("mapErrorToResponse : ApiError et sous-classes métier", () => {
  const conflict = mapErrorToResponse(new ApiError(409, "DUP", "Duplicate", { field: "email" }), {
    production: true,
  });
  assert.deepEqual(conflict, {
    status: 409,
    code: "DUP",
    message: "Duplicate",
    details: { field: "email" },
  });

  const stock = mapErrorToResponse(new InsufficientStockError([{ sku: "A", available: 0 }]), {
    production: true,
  });
  assert.equal(stock.status, 409);
  assert.equal(stock.code, "INSUFFICIENT_STOCK");
  assert.deepEqual(stock.details, [{ sku: "A", available: 0 }]);

  const notFound = mapErrorToResponse(new ResourceNotFoundError("Product"), {
    production: false,
  });
  assert.equal(notFound.status, 404);
  assert.equal(notFound.code, "NOT_FOUND");
  assert.equal(notFound.message, "Product not found");
  assert.equal(notFound.details, undefined);
});

test("mapErrorToResponse : ZodError → VALIDATION_ERROR avec détails", () => {
  const result = z.object({ email: z.email("Invalid email address") }).safeParse({ email: "nope" });
  assert.equal(result.success, false);
  if (result.success) return;

  const response = mapErrorToResponse(result.error, { production: true });
  assert.equal(response.status, 400);
  assert.equal(response.code, "VALIDATION_ERROR");
  assert.equal(response.message, "Invalid request data");
  assert.deepEqual(response.details, [{ path: "email", message: "Invalid email address" }]);
});

test("mapErrorToResponse : erreurs body-parser", () => {
  assert.deepEqual(mapErrorToResponse(errorWithType("entity.too.large"), { production: true }), {
    status: 413,
    code: "PAYLOAD_TOO_LARGE",
    message: "Request payload too large",
  });

  const invalidJson = mapErrorToResponse(
    Object.assign(new SyntaxError("Unexpected token"), { type: "entity.parse.failed", status: 400 }),
    { production: true },
  );
  assert.equal(invalidJson.status, 400);
  assert.equal(invalidJson.code, "INVALID_JSON");

  for (const type of ["charset.unsupported", "encoding.unsupported"]) {
    const response = mapErrorToResponse(errorWithType(type), { production: true });
    assert.equal(response.status, 415);
    assert.equal(response.code, "UNSUPPORTED_MEDIA_TYPE");
  }

  // Un SyntaxError sans marqueur body-parser reste une erreur interne.
  const codeSyntax = mapErrorToResponse(new SyntaxError("bug"), { production: false });
  assert.equal(codeSyntax.status, 500);
  assert.equal(codeSyntax.code, "INTERNAL_ERROR");
});

test("mapErrorToResponse : erreurs Prisma connues", () => {
  const duplicate = mapErrorToResponse({ code: "P2002" }, { production: true });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.code, "CONFLICT");
  assert.equal(duplicate.message, "Resource already exists");

  const missing = mapErrorToResponse({ code: "P2025" }, { production: true });
  assert.equal(missing.status, 404);
  assert.equal(missing.code, "NOT_FOUND");

  const txn = mapErrorToResponse({ code: "P2034" }, { production: true });
  assert.equal(txn.status, 409);
  assert.equal(txn.code, "TRANSACTION_CONFLICT");

  const fk = mapErrorToResponse({ code: "P2003" }, { production: true });
  assert.equal(fk.status, 409);
  assert.equal(fk.code, "RELATED_RESOURCE_CONFLICT");

  const dbDown = mapErrorToResponse({ code: "P1001" }, { production: true });
  assert.equal(dbDown.status, 503);
  assert.equal(dbDown.code, "SERVICE_UNAVAILABLE");

  const tooLong = mapErrorToResponse({ code: "P2000" }, { production: true });
  assert.equal(tooLong.status, 400);
  assert.equal(tooLong.code, "INVALID_VALUE");
});

test("mapErrorToResponse : erreurs inattendues, divulgation prod/dev", () => {
  const error = new Error("connection string with password");

  const production = mapErrorToResponse(error, { production: true });
  assert.deepEqual(production, {
    status: 500,
    code: "INTERNAL_ERROR",
    message: "Internal server error",
  });
  assert.equal(production.details, undefined);

  const development = mapErrorToResponse(error, { production: false });
  assert.equal(development.status, 500);
  assert.equal(development.code, "INTERNAL_ERROR");
  assert.equal(development.message, "connection string with password");
  assert.equal(development.details, undefined);

  for (const thrown of ["string error", 42, null, undefined, { message: "object" }]) {
    const response = mapErrorToResponse(thrown, { production: false });
    assert.equal(response.status, 500);
    assert.equal(response.code, "INTERNAL_ERROR");
    assert.equal(response.message, "Internal server error");
  }
});
