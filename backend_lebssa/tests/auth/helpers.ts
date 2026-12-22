import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import type { Express } from "express";
import request from "supertest";
import { env } from "../../src/config/env";
import { prisma } from "../../src/config/database";
import { resend } from "../../src/integrations/resend";
import {
  AUTH_COOKIES,
  type UserRole,
} from "../../src/modules/auth/auth.types";
import "../setup/env";
import { resetDatabase } from "../setup/database";
import { captureResendEmails, type CapturedEmail } from "../setup/resend";

export { captureResendEmails };

export { resetDatabase };

export const TEST_PASSWORD = "CorrectHorse1";
export const TEST_PASSWORD_HASH = bcrypt.hashSync(TEST_PASSWORD, 4);

let ipCounter = 0;

export function nextTestIp(): string {
  ipCounter += 1;
  return `198.51.100.${(ipCounter % 250) + 1}`;
}


export async function createUser(
  options: {
    email?: string;
    password?: string;
    role?: UserRole;
    firstName?: string;
    lastName?: string;
  } = {},
) {
  const email = options.email ?? `user-${randomUUID()}@example.com`;
  const password = options.password ?? TEST_PASSWORD;
  const passwordHash =
    password === TEST_PASSWORD ? TEST_PASSWORD_HASH : await bcrypt.hash(password, 4);

  return prisma.user.create({
    data: {
      firstName: options.firstName ?? "Test",
      lastName: options.lastName ?? "User",
      email,
      passwordHash,
      role: options.role ?? "CUSTOMER",
    },
  });
}

export function postApi(
  app: Express,
  path: string,
  options: { cookie?: string; ip?: string } = {},
) {
  const req = request(app)
    .post(path)
    .set("Origin", env.CORS_ORIGIN)
    .set("X-Forwarded-For", options.ip ?? nextTestIp());

  if (options.cookie) {
    req.set("Cookie", options.cookie);
  }
  return req;
}

export function postWithoutOrigin(
  app: Express,
  path: string,
  options: { ip?: string } = {},
) {
  return request(app)
    .post(path)
    .set("X-Forwarded-For", options.ip ?? nextTestIp());
}

export function getApi(
  app: Express,
  path: string,
  options: { cookie?: string; ip?: string } = {},
) {
  const req = request(app)
    .get(path)
    .set("X-Forwarded-For", options.ip ?? nextTestIp());

  if (options.cookie) {
    req.set("Cookie", options.cookie);
  }
  return req;
}

export function getSetCookieHeaders(res: { headers: unknown }): string[] {
  const headers = res.headers as Record<string, unknown>;
  const raw = headers["set-cookie"];
  if (Array.isArray(raw)) {
    return raw.filter((value): value is string => typeof value === "string");
  }
  return typeof raw === "string" ? [raw] : [];
}

export function findSetCookie(
  res: { headers: unknown },
  name: string,
): string | undefined {
  return getSetCookieHeaders(res).find((header) => header.startsWith(`${name}=`));
}

export function requireCookie(
  res: { headers: unknown },
  name: string,
): string {
  const header = findSetCookie(res, name);
  assert.ok(header, `Expected Set-Cookie header for ${name}`);
  return header;
}

export function cookiePair(header: string): string {
  const pair = header.split(";")[0];
  assert.ok(pair, "Expected a cookie pair");
  return pair;
}

export function authCookieHeader(res: { headers: unknown }): string {
  const access = cookiePair(requireCookie(res, AUTH_COOKIES.accessToken));
  const refresh = cookiePair(requireCookie(res, AUTH_COOKIES.refreshToken));
  return `${access}; ${refresh}`;
}

export async function loginApi(
  app: Express,
  email: string,
  password: string = TEST_PASSWORD,
  ip?: string,
) {
  return postApi(app, "/api/auth/login", { ip }).send({ email, password });
}

export async function createSession(
  app: Express,
  email: string,
  password: string = TEST_PASSWORD,
) {
  const response = await loginApi(app, email, password);
  assert.equal(response.status, 200);
  return {
    response,
    accessCookie: cookiePair(requireCookie(response, AUTH_COOKIES.accessToken)),
    refreshCookie: cookiePair(requireCookie(response, AUTH_COOKIES.refreshToken)),
    setCookies: getSetCookieHeaders(response),
  };
}

export function extractResetToken(email: CapturedEmail): string {
  const body = typeof email.text === "string" ? email.text : "";
  const match = /reset-password\?token=([A-Za-z0-9_-]{43})/.exec(body);
  assert.ok(match?.[1], "Expected a reset token in the email body");
  return match[1];
}

export function extractResetUrl(email: CapturedEmail): string {
  const body = typeof email.text === "string" ? email.text : "";
  const match = /(https?:\/\/\S+reset-password\?token=[A-Za-z0-9_-]{43})/.exec(
    body,
  );
  assert.ok(match?.[1], "Expected a reset URL in the email body");
  return match[1];
}
