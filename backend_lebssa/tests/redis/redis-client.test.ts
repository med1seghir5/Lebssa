import assert from "node:assert/strict";
import { test } from "node:test";
import { env } from "../../src/config/env";
import {
  closeRedis,
  connectRedis,
  delKey,
  deleteByPattern,
  getJson,
  getRedis,
  isRedisEnabled,
  redisKey,
  setJson,
} from "../../src/config/redis";
import { ApiError } from "../../src/utils/api-response";
import "../setup/env";

const disabled = { skip: isRedisEnabled() };

test("redisKey : espace de noms lebassti:<env>:… et validation des segments", () => {
  assert.equal(redisKey("cache", "product", "abc"), `lebassti:${env.NODE_ENV}:cache:product:abc`);
  assert.equal(redisKey("  cache  "), `lebassti:${env.NODE_ENV}:cache`);

  const invalid: string[][] = [
    [],
    [""],
    ["   "],
    ["a b"],
    ["a:b"],
    ["a*b"],
    ["a?b"],
    ["a[b]"],
  ];
  for (const parts of invalid) {
    assert.throws(() => redisKey(...parts), JSON.stringify(parts));
  }
});

test("setJson : TTL strictement positif et entier, même Redis désactivé", async () => {
  const key = redisKey("cache", "ttl");
  for (const ttl of [0, -1, 1.5, Number.NaN]) {
    await assert.rejects(setJson(key, { a: 1 }, ttl), RangeError);
  }
});

test("deleteByPattern : refuse les motifs hors espace de noms ou trop larges", async () => {
  const patterns = [
    "*",
    "other:*",
    `lebassti:${env.NODE_ENV}:*`,
    `lebassti:${env.NODE_ENV}:`,
    "lebassti:*",
  ];
  for (const pattern of patterns) {
    await assert.rejects(deleteByPattern(pattern), pattern);
  }
});

test("Redis désactivé : helpers sans effet et getRedis lève REDIS_UNAVAILABLE", disabled, async () => {
  assert.equal(isRedisEnabled(), false);
  await connectRedis();
  await closeRedis();

  const key = redisKey("cache", "noop");
  await setJson(key, { ok: true }, 60);
  assert.equal(await getJson(key), null);
  await delKey(key);
  assert.equal(await deleteByPattern(`${key}:*`), 0);

  assert.throws(
    () => getRedis(),
    (error: unknown) =>
      error instanceof ApiError &&
      error.statusCode === 500 &&
      error.code === "REDIS_UNAVAILABLE",
  );
});
