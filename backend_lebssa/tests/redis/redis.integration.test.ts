// Tests d'intégration Redis : ignorés sauf si `REDIS_URL` pointe vers un Redis
// jetable (ex. `docker run --rm -p 6380:6379 redis:7-alpine` puis
// `REDIS_URL=redis://127.0.0.1:6380/1`). Voir TESTING.md.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  closeRedis,
  connectRedis,
  deleteByPattern,
  getJson,
  getRedis,
  isRedisEnabled,
  redisKey,
  setJson,
} from "../../src/config/redis";
import { createRateLimitStore } from "../../src/middlewares/rate-limit-store";
import "../setup/env";

const skip = !isRedisEnabled();

before(async () => {
  if (!skip) {
    await connectRedis();
  }
});

after(async () => {
  if (!skip) {
    await closeRedis();
  }
});

test("intégration : setJson/getJson, TTL et valeur corrompue", { skip }, async () => {
  const key = redisKey("it", "value", String(Date.now()));

  await setJson(key, { hello: "world" }, 30);
  assert.deepEqual(await getJson<{ hello: string }>(key), { hello: "world" });

  await getRedis().set(key, "not-json");
  assert.equal(await getJson(key), null);

  await setJson(key, { short: true }, 1);
  await new Promise((resolve) => setTimeout(resolve, 1_200));
  assert.equal(await getJson(key), null);
});

test("intégration : deleteByPattern ne supprime que le préfixe ciblé", { skip }, async () => {
  const client = getRedis();
  const scope = redisKey("it", "scan", String(Date.now()));
  await client.set(`${scope}:a`, "1");
  await client.set(`${scope}:b`, "2");
  await client.set(`${scope}:other:c`, "3");

  assert.equal(await deleteByPattern(`${scope}:a*`), 1);
  assert.equal(await deleteByPattern(`${scope}:*`), 2);
});

test("intégration : compteur partagé entre deux stores Redis", { skip }, async () => {
  const prefix = `it-shared-${Date.now()}`;
  const storeA = createRateLimitStore({ prefix, failClosed: true });
  const storeB = createRateLimitStore({ prefix, failClosed: true });
  assert.ok(storeA && storeB);

  const first = await storeA.increment("127.0.0.1");
  const second = await storeB.increment("127.0.0.1");
  assert.equal(first.totalHits, 1);
  assert.equal(second.totalHits, 2);
});
