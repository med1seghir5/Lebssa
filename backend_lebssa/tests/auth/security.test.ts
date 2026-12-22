import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import request from "supertest";
import { createApp } from "../../src/app";
import { env } from "../../src/config/env";
import { prisma } from "../../src/config/database";
import { AUTH_COOKIES } from "../../src/modules/auth/auth.types";
import {
  TEST_PASSWORD,
  createUser,
  getApi,
  getSetCookieHeaders,
  nextTestIp,
  postApi,
  postWithoutOrigin,
  resetDatabase,
} from "./helpers";

const app = createApp();

beforeEach(resetDatabase);

after(async () => {
  await prisma.$disconnect();
});

test("CSRF : absence, origine différente ou origine nulle refusées avant le contrôleur", async () => {
  await createUser({ email: "csrf@example.com" });

  const withoutOrigin = await postWithoutOrigin(app, "/api/auth/login").send({
    email: "csrf@example.com",
    password: TEST_PASSWORD,
  });
  assert.equal(withoutOrigin.status, 403);
  assert.equal(withoutOrigin.body.success, false);
  assert.equal(withoutOrigin.body.error.code, "CSRF_REJECTED");
  assert.equal(withoutOrigin.body.error.details, undefined);
  assert.equal(getSetCookieHeaders(withoutOrigin).length, 0);
  assert.equal(await prisma.session.count(), 0);

  const wrongOrigin = await request(app)
    .post("/api/auth/login")
    .set("Origin", "http://localhost:3001")
    .set("X-Forwarded-For", nextTestIp())
    .send({ email: "csrf@example.com", password: TEST_PASSWORD });
  assert.equal(wrongOrigin.status, 403);
  assert.equal(wrongOrigin.body.error.code, "CSRF_REJECTED");

  const nullOrigin = await request(app)
    .post("/api/auth/login")
    .set("Origin", "null")
    .set("X-Forwarded-For", nextTestIp())
    .send({ email: "csrf@example.com", password: TEST_PASSWORD });
  assert.equal(nullOrigin.status, 403);
  assert.equal(nullOrigin.body.error.code, "CSRF_REJECTED");
});

test("CSRF : repli Referer accepté, GET sûr non concerné, en-têtes CORS corrects", async () => {
  await createUser({ email: "referer@example.com" });

  const viaReferer = await request(app)
    .post("/api/auth/login")
    .set("Referer", `${env.CORS_ORIGIN}/login`)
    .set("X-Forwarded-For", nextTestIp())
    .send({ email: "referer@example.com", password: TEST_PASSWORD });

  assert.equal(viaReferer.status, 200);
  assert.equal(
    viaReferer.headers["access-control-allow-origin"],
    env.CORS_ORIGIN,
  );
  assert.equal(viaReferer.headers["access-control-allow-credentials"], "true");

  const safeGet = await getApi(app, "/api/auth/me");
  assert.equal(safeGet.status, 401);
  assert.equal(safeGet.body.error.code, "AUTH_REQUIRED");

  const preflight = await request(app)
    .options("/api/auth/login")
    .set("Origin", env.CORS_ORIGIN)
    .set("Access-Control-Request-Method", "POST")
    .set("Access-Control-Request-Headers", "content-type");
  assert.equal(preflight.status, 204);
  assert.equal(
    preflight.headers["access-control-allow-origin"],
    env.CORS_ORIGIN,
  );
  assert.equal(preflight.headers["access-control-allow-credentials"], "true");
});

test("limites de payload : JSON trop volumineux et JSON mal formé", async () => {
  const tooLarge = await postApi(app, "/api/auth/login").send({
    email: "large@example.com",
    password: "x".repeat(20_000),
  });
  assert.equal(tooLarge.status, 413);
  assert.equal(tooLarge.body.error.code, "PAYLOAD_TOO_LARGE");
  assert.equal(tooLarge.body.error.details, undefined);

  const malformed = await request(app)
    .post("/api/auth/login")
    .set("Origin", env.CORS_ORIGIN)
    .set("X-Forwarded-For", nextTestIp())
    .set("Content-Type", "application/json")
    .send('{"email":');
  assert.equal(malformed.status, 400);
  assert.equal(malformed.body.error.code, "INVALID_JSON");
});

test("réponses uniformes : santé, route inconnue, jeton invalide sans détail", async () => {
  const health = await request(app)
    .get("/health")
    .set("X-Forwarded-For", nextTestIp());
  assert.equal(health.status, 200);
  assert.deepEqual(health.body, { status: "ok" });

  const unknown = await getApi(app, "/api/unknown-route");
  assert.equal(unknown.status, 404);
  assert.equal(unknown.body.success, false);
  assert.equal(unknown.body.error.code, "NOT_FOUND");

  const invalidToken = await getApi(app, "/api/auth/me", {
    cookie: `${AUTH_COOKIES.accessToken}=not.a.valid.jwt`,
  });
  assert.equal(invalidToken.status, 401);
  assert.equal(invalidToken.body.error.code, "INVALID_TOKEN");
  assert.equal(invalidToken.body.error.message, "Invalid or expired access token");
  assert.equal(invalidToken.body.error.details, undefined);
  assert.equal(invalidToken.body.error.stack, undefined);
});
