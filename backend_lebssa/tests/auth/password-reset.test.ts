import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, afterEach, beforeEach, test } from "node:test";
import { createApp } from "../../src/app";
import { env } from "../../src/config/env";
import { prisma } from "../../src/config/database";
import { verifyPassword } from "../../src/modules/auth/auth.password";
import { hashToken } from "../../src/modules/auth/auth.tokens";
import {
  TEST_PASSWORD,
  captureResendEmails,
  createSession,
  createUser,
  extractResetToken,
  extractResetUrl,
  getSetCookieHeaders,
  loginApi,
  postApi,
  requireCookie,
  resetDatabase,
} from "./helpers";

const app = createApp();
const FORGOT_MESSAGE =
  "If an account exists with this email, a reset link will be sent.";

let capture: ReturnType<typeof captureResendEmails>;

beforeEach(async () => {
  await resetDatabase();
  capture = captureResendEmails();
});

afterEach(() => {
  capture.restore();
});

after(async () => {
  await prisma.$disconnect();
});

function flushAsync(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

function forgot(appInstance: typeof app, email: string, ip?: string) {
  return postApi(appInstance, "/api/auth/forgot-password", { ip }).send({ email });
}

function reset(
  appInstance: typeof app,
  token: string,
  password: string,
  ip?: string,
) {
  return postApi(appInstance, "/api/auth/reset-password", { ip }).send({
    token,
    password,
    confirmPassword: password,
  });
}

test("mot de passe oublié : compte existant, e-mail capturé, hash seul stocké", async () => {
  const user = await createUser({ email: "reset@example.com", firstName: "Amina" });

  const response = await forgot(app, "  RESET@Example.COM ");
  await flushAsync();

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    success: true,
    data: { message: FORGOT_MESSAGE },
  });
  assert.equal(getSetCookieHeaders(response).length, 0);

  assert.equal(capture.sent.length, 1);
  const email = capture.sent[0];
  assert.ok(email);
  assert.equal(email.to, "reset@example.com");
  assert.equal(email.subject, "Reset your Lebassti password");
  assert.match(String(email.text), /Hello Amina/);
  assert.match(String(email.html), /Amina/);

  const token = extractResetToken(email);
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(
    extractResetUrl(email),
    `${env.FRONTEND_URL}/reset-password?token=${token}`,
  );

  const stored = await prisma.passwordResetToken.findUniqueOrThrow({
    where: { userId: user.id },
  });
  assert.notEqual(stored.tokenHash, token);
  assert.equal(stored.tokenHash, hashToken(token));
  assert.equal(stored.usedAt, null);
  assert.ok(stored.expiresAt.getTime() > Date.now() + 29 * 60 * 1000);
  assert.ok(stored.expiresAt.getTime() < Date.now() + 31 * 60 * 1000);
});

test("mot de passe oublié : compte inexistant, réponse identique sans e-mail", async () => {
  const existing = await createUser({ email: "existing-reset@example.com" });
  assert.ok(existing);

  const existingResponse = await forgot(app, "existing-reset@example.com");
  await flushAsync();
  assert.equal(capture.sent.length, 1);

  const unknownResponse = await forgot(app, "unknown-reset@example.com");
  await flushAsync();

  assert.equal(unknownResponse.status, 200);
  assert.deepEqual(unknownResponse.body, existingResponse.body);
  assert.equal(capture.sent.length, 1);
  assert.equal(await prisma.passwordResetToken.count(), 1);
  assert.equal(
    capture.sent.some((email) => email.to === "unknown-reset@example.com"),
    false,
  );
});

test("mot de passe oublié : une nouvelle demande invalide le lien précédent", async () => {
  const user = await createUser({ email: "replace@example.com" });

  await forgot(app, user.email);
  await flushAsync();
  await forgot(app, user.email);
  await flushAsync();

  assert.equal(capture.sent.length, 2);
  const firstToken = extractResetToken(capture.sent[0]!);
  const secondToken = extractResetToken(capture.sent[1]!);
  assert.notEqual(firstToken, secondToken);

  const stored = await prisma.passwordResetToken.findUniqueOrThrow({
    where: { userId: user.id },
  });
  assert.equal(stored.tokenHash, hashToken(secondToken));
  assert.equal(await prisma.passwordResetToken.count(), 1);

  const oldLink = await reset(app, firstToken, "NewCorrectHorse2");
  assert.equal(oldLink.status, 400);
  assert.equal(oldLink.body.error.code, "INVALID_RESET_TOKEN");

  const currentLink = await reset(app, secondToken, "NewCorrectHorse2");
  assert.equal(currentLink.status, 200);
});

test("reset valide : mot de passe, jeton et révocation de toutes les sessions", async () => {
  const user = await createUser({ email: "full-reset@example.com" });
  const firstSession = await createSession(app, user.email);
  const secondSession = await createSession(app, user.email);

  await forgot(app, user.email);
  await flushAsync();
  const token = extractResetToken(capture.sent[0]!);

  const response = await reset(app, token, "NewCorrectHorse2");
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    success: true,
    data: { message: "Password has been reset. Please log in again." },
  });
  assert.ok(getSetCookieHeaders(response).length >= 2);

  const tokenRow = await prisma.passwordResetToken.findUniqueOrThrow({
    where: { userId: user.id },
  });
  assert.ok(tokenRow.usedAt instanceof Date);

  const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  assert.equal(await verifyPassword(TEST_PASSWORD, updated.passwordHash), false);
  assert.equal(await verifyPassword("NewCorrectHorse2", updated.passwordHash), true);

  const sessions = await prisma.session.findMany({ where: { userId: user.id } });
  assert.equal(sessions.length, 2);
  for (const session of sessions) {
    assert.ok(session.revokedAt instanceof Date);
    assert.equal(session.revokedReason, "PASSWORD_RESET");
  }

  for (const cookie of [firstSession.refreshCookie, secondSession.refreshCookie]) {
    const refreshAttempt = await postApi(app, "/api/auth/refresh", { cookie });
    assert.equal(refreshAttempt.status, 401);
  }

  const oldPasswordLogin = await loginApi(app, user.email, TEST_PASSWORD);
  assert.equal(oldPasswordLogin.status, 401);

  const newPasswordLogin = await loginApi(app, user.email, "NewCorrectHorse2");
  assert.equal(newPasswordLogin.status, 200);

  const reused = await reset(app, token, "AnotherCorrectHorse3");
  assert.equal(reused.status, 400);
  assert.equal(reused.body.error.code, "INVALID_RESET_TOKEN");

  const unchanged = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
  });
  assert.equal(
    await verifyPassword("NewCorrectHorse2", unchanged.passwordHash),
    true,
  );
});

test("reset : jeton expiré ou inexistant renvoie la même erreur générique", async () => {
  const user = await createUser({ email: "expired-reset@example.com" });
  const expiredToken = randomBytes(32).toString("base64url");

  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(expiredToken),
      expiresAt: new Date(Date.now() - 1_000),
    },
  });

  const expiredResponse = await reset(app, expiredToken, "NewCorrectHorse2");
  assert.equal(expiredResponse.status, 400);
  assert.equal(expiredResponse.body.error.code, "INVALID_RESET_TOKEN");
  assert.equal(
    expiredResponse.body.error.message,
    "Invalid or expired reset token",
  );

  const unknownResponse = await reset(
    app,
    randomBytes(32).toString("base64url"),
    "NewCorrectHorse2",
  );
  assert.equal(unknownResponse.status, 400);
  assert.deepEqual(unknownResponse.body, expiredResponse.body);

  const row = await prisma.passwordResetToken.findUniqueOrThrow({
    where: { userId: user.id },
  });
  assert.equal(row.usedAt, null);

  const malformed = await reset(app, "too-short", "NewCorrectHorse2");
  assert.equal(malformed.status, 400);
  assert.equal(malformed.body.error.code, "VALIDATION_ERROR");
});

test("reset concurrent : un seul succès pour le même jeton", async () => {
  const user = await createUser({ email: "concurrent-reset@example.com" });
  const firstSession = await createSession(app, user.email);

  await forgot(app, user.email);
  await flushAsync();
  const token = extractResetToken(capture.sent[0]!);

  const responses = await Promise.all([
    reset(app, token, "NewCorrectHorse2"),
    reset(app, token, "NewCorrectHorse2"),
  ]);
  const statuses = responses.map((response) => response.status).sort();
  assert.deepEqual(statuses, [200, 400]);

  const stored = await prisma.passwordResetToken.findUniqueOrThrow({
    where: { userId: user.id },
  });
  assert.ok(stored.usedAt instanceof Date);

  const refreshAttempt = await postApi(app, "/api/auth/refresh", {
    cookie: firstSession.refreshCookie,
  });
  assert.equal(refreshAttempt.status, 401);

  const newLogin = await loginApi(app, user.email, "NewCorrectHorse2");
  assert.equal(newLogin.status, 200);
});

test("mot de passe oublié : échec Resend masqué par la réponse générique", async () => {
  await createUser({ email: "mail-failure@example.com" });
  const failingCapture = captureResendEmails({ fail: true });

  try {
    const response = await forgot(app, "mail-failure@example.com");
    await flushAsync();
    assert.equal(response.status, 200);
    assert.equal(response.body.data.message, FORGOT_MESSAGE);
  } finally {
    failingCapture.restore();
  }
});

test("limite de débit : forgot-password et reset-password", async () => {
  await createUser({ email: "rate-forgot@example.com" });
  const forgotIp = "203.0.113.30";

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await forgot(app, "rate-forgot@example.com", forgotIp);
    assert.equal(response.status, 200);
  }
  const forgotLimited = await forgot(app, "rate-forgot@example.com", forgotIp);
  assert.equal(forgotLimited.status, 429);
  assert.equal(forgotLimited.body.error.code, "RATE_LIMITED");
  await flushAsync();

  const resetIp = "203.0.113.31";
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const response = await reset(app, "x", "weak", resetIp);
    assert.equal(response.status, 400);
  }
  const resetLimited = await reset(app, "x", "weak", resetIp);
  assert.equal(resetLimited.status, 429);
  assert.equal(resetLimited.body.error.code, "RATE_LIMITED");
});
