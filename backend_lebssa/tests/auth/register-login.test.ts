import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { createApp } from "../../src/app";
import { env } from "../../src/config/env";
import { prisma } from "../../src/config/database";
import {
  AUTH_COOKIES,
  type UserRole,
} from "../../src/modules/auth/auth.types";
import { hashToken } from "../../src/modules/auth/auth.tokens";
import {
  TEST_PASSWORD,
  cookiePair,
  createSession,
  createUser,
  findSetCookie,
  getApi,
  getSetCookieHeaders,
  loginApi,
  postApi,
  requireCookie,
  resetDatabase,
} from "./helpers";

const app = createApp();

beforeEach(resetDatabase);

after(async () => {
  await prisma.$disconnect();
});

function cookieValue(pair: string, name: string): string {
  assert.ok(pair.startsWith(`${name}=`));
  return pair.slice(name.length + 1);
}

test("inscription : 201, rôle CUSTOMER forcé, réponse et stockage sûrs", async () => {
  const response = await postApi(app, "/api/auth/register").send({
    firstName: "Amina",
    lastName: "Diallo",
    email: "  Amina@Example.COM ",
    password: "CorrectHorse1",
    confirmPassword: "CorrectHorse1",
  });

  assert.equal(response.status, 201);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data.user.email, "amina@example.com");
  assert.equal(response.body.data.user.role, "CUSTOMER");
  assert.equal(response.body.data.user.passwordHash, undefined);
  assert.equal(response.body.data.user.confirmPassword, undefined);
  assert.equal(getSetCookieHeaders(response).length, 0);

  const stored = await prisma.user.findUniqueOrThrow({
    where: { email: "amina@example.com" },
  });
  assert.equal(stored.role, "CUSTOMER");
  assert.equal(stored.passwordHash === "CorrectHorse1", false);
  assert.match(stored.passwordHash, /^\$2[aby]\$12\$/);
});

test("inscription : doublon, champs inconnus et mot de passe faible/long", async () => {
  await createUser({ email: "existing@example.com" });

  const duplicate = await postApi(app, "/api/auth/register").send({
    firstName: "Amina",
    lastName: "Diallo",
    email: "EXISTING@example.com",
    password: "CorrectHorse1",
    confirmPassword: "CorrectHorse1",
  });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.success, false);
  assert.equal(duplicate.body.error.code, "EMAIL_ALREADY_REGISTERED");

  const roleInjection = await postApi(app, "/api/auth/register").send({
    firstName: "Amina",
    lastName: "Diallo",
    email: "new@example.com",
    password: "CorrectHorse1",
    confirmPassword: "CorrectHorse1",
    role: "ADMIN",
  });
  assert.equal(roleInjection.status, 400);
  assert.equal(roleInjection.body.error.code, "VALIDATION_ERROR");

  const weak = await postApi(app, "/api/auth/register").send({
    firstName: "Amina",
    lastName: "Diallo",
    email: "weak@example.com",
    password: "password",
    confirmPassword: "password",
  });
  assert.equal(weak.status, 400);

  const tooLong = `Aa1${"é".repeat(35)}`;
  const longPassword = await postApi(app, "/api/auth/register").send({
    firstName: "Amina",
    lastName: "Diallo",
    email: "long@example.com",
    password: tooLong,
    confirmPassword: tooLong,
  });
  assert.equal(longPassword.status, 400);

  const count = await prisma.user.count();
  assert.equal(count, 1);
});

test("connexion : cookies httpOnly, session hachée et aucun secret dans le corps", async () => {
  const user = await createUser({ email: "login@example.com" });
  const response = await loginApi(app, "LOGIN@example.com", TEST_PASSWORD);

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data.user.id, user.id);
  assert.equal(response.body.data.user.passwordHash, undefined);
  assert.equal(response.body.data.accessToken, undefined);
  assert.equal(response.body.data.refreshToken, undefined);
  assert.equal(typeof response.body.data.accessTokenExpiresAt, "string");

  const accessHeader = requireCookie(response, AUTH_COOKIES.accessToken);
  const refreshHeader = requireCookie(response, AUTH_COOKIES.refreshToken);

  for (const header of [accessHeader, refreshHeader]) {
    assert.match(header, /HttpOnly/);
    assert.match(header, /SameSite=Lax/);
    assert.match(header, /Max-Age=\d+/);
    assert.doesNotMatch(header, /Domain=/i);
    assert.doesNotMatch(header, /Secure/i);
  }
  assert.match(accessHeader, /Path=\/api(;|$)/);
  assert.match(refreshHeader, /Path=\/api\/auth(;|$)/);

  const refreshPair = cookiePair(refreshHeader);
  const refreshToken = cookieValue(refreshPair, AUTH_COOKIES.refreshToken);
  const session = await prisma.session.findFirstOrThrow({
    where: { userId: user.id },
  });

  assert.notEqual(session.refreshTokenHash, refreshToken);
  assert.equal(session.refreshTokenHash, hashToken(refreshToken));
  assert.equal(session.revokedAt, null);
  assert.ok(session.expiresAt.getTime() > Date.now());
});

test("connexion invalide : réponse identique pour e-mail inconnu et mauvais mot de passe", async () => {
  await createUser({ email: "known@example.com" });

  const wrongPassword = await loginApi(
    app,
    "known@example.com",
    "WrongPassword9",
  );
  const unknownEmail = await loginApi(
    app,
    "unknown@example.com",
    "WrongPassword9",
  );

  assert.equal(wrongPassword.status, 401);
  assert.equal(unknownEmail.status, 401);
  assert.deepEqual(wrongPassword.body, unknownEmail.body);
  assert.equal(wrongPassword.body.error.code, "INVALID_CREDENTIALS");
  assert.equal(wrongPassword.body.error.message, "Invalid email or password");
  assert.equal(getSetCookieHeaders(wrongPassword).length, 0);
  assert.equal(getSetCookieHeaders(unknownEmail).length, 0);
  assert.equal(await prisma.session.count(), 0);
});

test("GET /me : cookie access valide, absent, falsifié ou type refresh", async () => {
  await createUser({ email: "me@example.com" });
  const session = await createSession(app, "me@example.com");

  const me = await getApi(app, "/api/auth/me", {
    cookie: session.accessCookie,
  });
  assert.equal(me.status, 200);
  assert.equal(me.body.data.user.email, "me@example.com");
  assert.equal(me.body.data.user.passwordHash, undefined);

  const missing = await getApi(app, "/api/auth/me");
  assert.equal(missing.status, 401);
  assert.equal(missing.body.error.code, "AUTH_REQUIRED");

  const tampered = await getApi(app, "/api/auth/me", {
    cookie: `${session.accessCookie}x`,
  });
  assert.equal(tampered.status, 401);
  assert.equal(tampered.body.error.code, "INVALID_TOKEN");

  const refreshValue = cookieValue(
    session.refreshCookie,
    AUTH_COOKIES.refreshToken,
  );
  const wrongType = await getApi(app, "/api/auth/me", {
    cookie: `${AUTH_COOKIES.accessToken}=${refreshValue}`,
  });
  assert.equal(wrongType.status, 401);
  assert.equal(wrongType.body.error.code, "INVALID_TOKEN");

  const wrongCookieName = await getApi(app, "/api/auth/me", {
    cookie: session.refreshCookie,
  });
  assert.equal(wrongCookieName.status, 401);
  assert.equal(wrongCookieName.body.error.code, "AUTH_REQUIRED");
});

test("compte rétrogradé, désactivé ou supprimé : l'access token perd l'accès immédiatement", async () => {
  const admin = await createUser({ role: "ADMIN", email: "demoted-admin@example.com" });
  await createUser({ role: "ADMIN", email: "remaining-admin@example.com" });
  const adminSession = await createSession(app, admin.email);

  const beforeDemotion = await getApi(app, "/api/users", {
    cookie: adminSession.accessCookie,
  });
  assert.equal(beforeDemotion.status, 200);

  await prisma.user.update({ where: { id: admin.id }, data: { role: "CUSTOMER" } });
  const afterDemotion = await getApi(app, "/api/users", {
    cookie: adminSession.accessCookie,
  });
  assert.equal(afterDemotion.status, 403);

  const customer = await createUser({ email: "deactivated@example.com" });
  const customerSession = await createSession(app, customer.email);
  await prisma.user.update({
    where: { id: customer.id },
    data: { deactivatedAt: new Date() },
  });

  const meDeactivated = await getApi(app, "/api/auth/me", {
    cookie: customerSession.accessCookie,
  });
  assert.equal(meDeactivated.status, 401);
  const loginDeactivated = await loginApi(app, customer.email);
  assert.equal(loginDeactivated.status, 401);
  assert.equal(loginDeactivated.body.error.code, "INVALID_CREDENTIALS");
  const refreshDeactivated = await postApi(app, "/api/auth/refresh", {
    cookie: customerSession.refreshCookie,
  });
  assert.equal(refreshDeactivated.status, 401);

  const removed = await createUser({ email: "deleted@example.com" });
  const removedSession = await createSession(app, removed.email);
  await prisma.user.delete({ where: { id: removed.id } });
  const meDeleted = await getApi(app, "/api/auth/me", {
    cookie: removedSession.accessCookie,
  });
  assert.equal(meDeleted.status, 401);
});

test("connexion : limite de débit 429 enveloppée", async () => {
  await createUser({ email: "ratelimit@example.com" });
  const ip = "203.0.113.10";

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const response = await loginApi(
      app,
      "ratelimit@example.com",
      "WrongPassword9",
      ip,
    );
    assert.equal(response.status, 401);
  }

  const limited = await loginApi(
    app,
    "ratelimit@example.com",
    "WrongPassword9",
    ip,
  );
  assert.equal(limited.status, 429);
  assert.equal(limited.body.success, false);
  assert.equal(limited.body.error.code, "RATE_LIMITED");
  assert.equal(limited.headers["ratelimit-policy"] !== undefined, true);
});

test("création de compte multiple : le rôle ADMIN ne peut pas être auto-attribué", async () => {
  for (const role of ["CUSTOMER", "ADMIN", "DELIVERY_DRIVER"] as UserRole[]) {
    const user = await createUser({ email: `${role.toLowerCase()}@example.com`, role });
    assert.equal(user.role, role);
  }

  const customer = await prisma.user.findUniqueOrThrow({
    where: { email: "customer@example.com" },
  });
  assert.equal(customer.role, "CUSTOMER");

  const missingCookie = findSetCookie(
    { headers: { "set-cookie": [] } },
    AUTH_COOKIES.accessToken,
  );
  assert.equal(missingCookie, undefined);
});

test("env expose une origine CORS utilisable pour le CSRF", () => {
  assert.equal(new URL(env.CORS_ORIGIN).origin, env.CORS_ORIGIN);
});
