import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { createApp } from "../../src/app";
import { prisma } from "../../src/config/database";
import { hashToken } from "../../src/modules/auth/auth.tokens";
import { AUTH_COOKIES } from "../../src/modules/auth/auth.types";
import {
  cookiePair,
  createSession,
  createUser,
  findSetCookie,
  getSetCookieHeaders,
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

function refreshTokenFromCookieHeader(header: string): string {
  return cookieValue(cookiePair(header), AUTH_COOKIES.refreshToken);
}

test("refresh : rotation atomique, nouveau hash et session active", async () => {
  const user = await createUser({ email: "refresh@example.com" });
  const first = await createSession(app, user.email);
  const oldToken = refreshTokenFromCookieHeader(first.refreshCookie);

  const response = await postApi(app, "/api/auth/refresh", {
    cookie: first.refreshCookie,
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data.user.id, user.id);
  assert.equal(response.body.data.user.passwordHash, undefined);

  const nextRefreshHeader = requireCookie(response, AUTH_COOKIES.refreshToken);
  const nextAccessHeader = requireCookie(response, AUTH_COOKIES.accessToken);
  const nextToken = refreshTokenFromCookieHeader(nextRefreshHeader);

  assert.notEqual(nextToken, oldToken);
  assert.match(nextAccessHeader, /HttpOnly/);
  assert.match(nextRefreshHeader, /HttpOnly/);

  const session = await prisma.session.findFirstOrThrow({
    where: { userId: user.id },
  });
  assert.equal(session.refreshTokenHash, hashToken(nextToken));
  assert.equal(session.previousTokenHash, hashToken(oldToken));
  assert.ok(session.previousRotatedAt instanceof Date);
  assert.equal(session.revokedAt, null);
  assert.ok(session.expiresAt.getTime() > Date.now());
});

test("refresh : l'ancien jeton est refusé; hors grâce il révoque toute la session", async () => {
  const user = await createUser({ email: "reuse@example.com" });
  const first = await createSession(app, user.email);

  const rotated = await postApi(app, "/api/auth/refresh", {
    cookie: first.refreshCookie,
  });
  assert.equal(rotated.status, 200);
  const nextRefreshCookie = cookiePair(
    requireCookie(rotated, AUTH_COOKIES.refreshToken),
  );

  // Dans la fenêtre de grâce : conflit de concurrence, aucune révocation.
  const withinGrace = await postApi(app, "/api/auth/refresh", {
    cookie: first.refreshCookie,
  });
  assert.equal(withinGrace.status, 409);
  assert.equal(withinGrace.body.error.code, "REFRESH_CONFLICT");
  assert.equal(getSetCookieHeaders(withinGrace).length, 0);

  const activeAfterConflict = await prisma.session.findFirstOrThrow({
    where: { userId: user.id },
  });
  assert.equal(activeAfterConflict.revokedAt, null);

  // Hors grâce : réutilisation détectée, session révoquée, cookies effacés.
  await prisma.session.updateMany({
    where: { userId: user.id },
    data: { previousRotatedAt: new Date(Date.now() - 20_000) },
  });

  const reuse = await postApi(app, "/api/auth/refresh", {
    cookie: first.refreshCookie,
  });
  assert.equal(reuse.status, 401);
  assert.equal(reuse.body.error.code, "INVALID_REFRESH_TOKEN");
  assert.equal(reuse.body.error.message, "Invalid or expired refresh token");
  assert.ok(getSetCookieHeaders(reuse).length >= 2);

  const revoked = await prisma.session.findFirstOrThrow({
    where: { userId: user.id },
  });
  assert.ok(revoked.revokedAt instanceof Date);
  assert.equal(revoked.revokedReason, "REFRESH_TOKEN_REUSE");

  const afterRevocation = await postApi(app, "/api/auth/refresh", {
    cookie: nextRefreshCookie,
  });
  assert.equal(afterRevocation.status, 401);
});

test("refresh concurrent : un succès, un conflit, session non révoquée", async () => {
  const user = await createUser({ email: "concurrent@example.com" });
  const session = await createSession(app, user.email);

  const responses = await Promise.all([
    postApi(app, "/api/auth/refresh", { cookie: session.refreshCookie }),
    postApi(app, "/api/auth/refresh", { cookie: session.refreshCookie }),
  ]);

  const statuses = responses.map((response) => response.status).sort();
  assert.deepEqual(statuses, [200, 409]);

  const conflict = responses.find((response) => response.status === 409);
  const success = responses.find((response) => response.status === 200);
  assert.ok(conflict);
  assert.ok(success);
  assert.equal(conflict.body.error.code, "REFRESH_CONFLICT");
  assert.equal(
    getSetCookieHeaders(conflict).some((header) =>
      header.startsWith(`${AUTH_COOKIES.refreshToken}=`),
    ),
    false,
  );

  const stored = await prisma.session.findFirstOrThrow({
    where: { userId: user.id },
  });
  assert.equal(stored.revokedAt, null);
  assert.equal(stored.revokedReason, null);

  const winningRefreshCookie = cookiePair(
    requireCookie(success, AUTH_COOKIES.refreshToken),
  );
  const retry = await postApi(app, "/api/auth/refresh", {
    cookie: winningRefreshCookie,
  });
  assert.equal(retry.status, 200);
});

test("refresh : cookie absent, falsifié, type access ou session expirée", async () => {
  const user = await createUser({ email: "invalid-refresh@example.com" });
  const session = await createSession(app, user.email);

  const missing = await postApi(app, "/api/auth/refresh");
  assert.equal(missing.status, 401);
  assert.equal(missing.body.error.code, "INVALID_REFRESH_TOKEN");
  assert.ok(findSetCookie(missing, AUTH_COOKIES.refreshToken));

  const tampered = await postApi(app, "/api/auth/refresh", {
    cookie: `${session.refreshCookie}x`,
  });
  assert.equal(tampered.status, 401);
  assert.equal(tampered.body.error.code, "INVALID_REFRESH_TOKEN");

  const accessAsRefresh = await postApi(app, "/api/auth/refresh", {
    cookie: session.accessCookie,
  });
  assert.equal(accessAsRefresh.status, 401);
  assert.equal(accessAsRefresh.body.error.code, "INVALID_REFRESH_TOKEN");

  await prisma.session.updateMany({
    where: { userId: user.id },
    data: { expiresAt: new Date(Date.now() - 1_000) },
  });

  const expired = await postApi(app, "/api/auth/refresh", {
    cookie: session.refreshCookie,
  });
  assert.equal(expired.status, 401);
  assert.equal(expired.body.error.code, "INVALID_REFRESH_TOKEN");
  assert.ok(getSetCookieHeaders(expired).length >= 2);
});

test("logout : révoque la session, efface les cookies et reste idempotent", async () => {
  const user = await createUser({ email: "logout@example.com" });
  const session = await createSession(app, user.email);

  const response = await postApi(app, "/api/auth/logout", {
    cookie: session.refreshCookie,
  });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    success: true,
    data: { message: "Logged out successfully" },
  });

  const accessClear = requireCookie(response, AUTH_COOKIES.accessToken);
  const refreshClear = requireCookie(response, AUTH_COOKIES.refreshToken);
  for (const header of [accessClear, refreshClear]) {
    assert.match(header, /Max-Age=0/);
    assert.match(header, /HttpOnly/);
    assert.match(header, /SameSite=Lax/);
  }
  assert.match(accessClear, /Path=\/api(;|$)/);
  assert.match(refreshClear, /Path=\/api\/auth(;|$)/);

  const stored = await prisma.session.findFirstOrThrow({
    where: { userId: user.id },
  });
  assert.ok(stored.revokedAt instanceof Date);
  assert.equal(stored.revokedReason, "LOGOUT");

  const refreshAfterLogout = await postApi(app, "/api/auth/refresh", {
    cookie: session.refreshCookie,
  });
  assert.equal(refreshAfterLogout.status, 401);

  const secondLogout = await postApi(app, "/api/auth/logout", {
    cookie: session.refreshCookie,
  });
  assert.equal(secondLogout.status, 200);

  const logoutWithoutCookie = await postApi(app, "/api/auth/logout");
  assert.equal(logoutWithoutCookie.status, 200);
  assert.ok(findSetCookie(logoutWithoutCookie, AUTH_COOKIES.accessToken));
});

test("logout : une autre session du même utilisateur reste active", async () => {
  const user = await createUser({ email: "multi-session@example.com" });
  const first = await createSession(app, user.email);
  const second = await createSession(app, user.email);

  const response = await postApi(app, "/api/auth/logout", {
    cookie: first.refreshCookie,
  });
  assert.equal(response.status, 200);

  const activeSessions = await prisma.session.count({
    where: { userId: user.id, revokedAt: null },
  });
  const revokedSessions = await prisma.session.count({
    where: { userId: user.id, revokedAt: { not: null } },
  });
  assert.equal(activeSessions, 1);
  assert.equal(revokedSessions, 1);

  const otherRefresh = await postApi(app, "/api/auth/refresh", {
    cookie: second.refreshCookie,
  });
  assert.equal(otherRefresh.status, 200);
});

test("logout avec un ancien refresh token ne révoque pas la session courante", async () => {
  const user = await createUser({ email: "logout-old@example.com" });
  const initial = await createSession(app, user.email);
  const rotated = await postApi(app, "/api/auth/refresh", {
    cookie: initial.refreshCookie,
  });
  assert.equal(rotated.status, 200);
  const currentRefresh = cookiePair(
    requireCookie(rotated, AUTH_COOKIES.refreshToken),
  );

  const staleLogout = await postApi(app, "/api/auth/logout", {
    cookie: initial.refreshCookie,
  });
  assert.equal(staleLogout.status, 200);

  const stored = await prisma.session.findFirstOrThrow({
    where: { userId: user.id },
  });
  assert.equal(stored.revokedAt, null);

  const currentStillWorks = await postApi(app, "/api/auth/refresh", {
    cookie: currentRefresh,
  });
  assert.equal(currentStillWorks.status, 200);
});
