import assert from "node:assert/strict";
import { test } from "node:test";
import type { Store } from "express-rate-limit";
import { isRedisEnabled } from "../../src/config/redis";
import { createRateLimitStore, withFailurePolicy } from "../../src/middlewares/rate-limit-store";
import { ApiError } from "../../src/utils/api-response";
import "../setup/env";

function failingStore(): Store {
  return {
    increment: async () => {
      throw new Error("redis down");
    },
    decrement: async () => {
      throw new Error("redis down");
    },
    resetKey: async () => {
      throw new Error("redis down");
    },
  };
}

test(
  "createRateLimitStore : undefined sans REDIS_URL (store mémoire conservé)",
  { skip: isRedisEnabled() },
  () => {
    assert.equal(createRateLimitStore({ prefix: "unit:test", failClosed: true }), undefined);
    assert.equal(createRateLimitStore({ prefix: "api:global", failClosed: false }), undefined);
  },
);

test("withFailurePolicy fail-closed : increment lève 503 SERVICE_UNAVAILABLE", async () => {
  const store = withFailurePolicy(failingStore(), true);
  await assert.rejects(
    async () => store.increment("127.0.0.1"),
    (error: unknown) =>
      error instanceof ApiError &&
      error.statusCode === 503 &&
      error.code === "SERVICE_UNAVAILABLE",
  );
});

test("withFailurePolicy fail-open : increment laisse passer la requête", async () => {
  const store = withFailurePolicy(failingStore(), false);
  assert.deepEqual(await store.increment("127.0.0.1"), { totalHits: 0, resetTime: undefined });
});

test("withFailurePolicy : decrement et resetKey n'échouent jamais, succès transmis", async () => {
  const failing = withFailurePolicy(failingStore(), true);
  await failing.decrement("k");
  await failing.resetKey("k");

  const resetTime = new Date(Date.now() + 1_000);
  const healthy: Store = {
    increment: async () => ({ totalHits: 3, resetTime }),
    decrement: async () => undefined,
    resetKey: async () => undefined,
  };
  const store = withFailurePolicy(healthy, true);
  assert.deepEqual(await store.increment("k"), { totalHits: 3, resetTime });
});
