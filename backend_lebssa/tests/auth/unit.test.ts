import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import jwt from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";
import { env } from "../../src/config/env";
import { authorize } from "../../src/middlewares/authorize";
import { isAllowedRequestOrigin } from "../../src/middlewares/csrf";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
  constantTimeEqual,
  durationToSeconds,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "../../src/modules/auth/auth.tokens";
import {
  PERMISSIONS,
  ROLE_PERMISSIONS,
  USER_ROLES,
  type UserRole,
} from "../../src/modules/auth/auth.types";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "../../src/modules/auth/auth.validation";
import { ApiError } from "../../src/utils/api-response";
import "../setup/env";

function assertApiError(
  callback: () => unknown,
  code: string,
  statusCode: number,
): void {
  assert.throws(callback, (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.code, code);
    assert.equal(error.statusCode, statusCode);
    return true;
  });
}

function runAuthorize(
  role: UserRole | undefined,
  options: Parameters<typeof authorize>[0],
): ApiError | undefined {
  const middleware = authorize(options);
  let receivedError: ApiError | undefined;
  const req = {
    auth: role ? { userId: randomUUID(), role } : undefined,
  } as unknown as Request;
  const res = {} as Response;
  const next: NextFunction = (error?: unknown) => {
    if (error !== undefined) {
      receivedError = error as ApiError;
    }
  };

  (middleware as (req: Request, res: Response, next: NextFunction) => void)(
    req,
    res,
    next,
  );

  return receivedError;
}

test("rôles et permissions correspondent au design C4 validé", () => {
  assert.deepEqual([...USER_ROLES], ["CUSTOMER", "ADMIN", "DELIVERY_DRIVER"]);
  assert.deepEqual(ROLE_PERMISSIONS.CUSTOMER, []);
  assert.deepEqual(ROLE_PERMISSIONS.ADMIN, [...PERMISSIONS]);
  assert.deepEqual(ROLE_PERMISSIONS.DELIVERY_DRIVER, ["orders:deliver"]);
});

test("inscription : strict, normalisation e-mail et limite de 72 octets", () => {
  const valid = registerSchema.parse({
    firstName: "  Amina ",
    lastName: " Diallo ",
    email: "  AMINA@Example.COM ",
    password: "CorrectHorse1",
    confirmPassword: "CorrectHorse1",
  });

  assert.equal(valid.email, "amina@example.com");
  assert.equal(valid.firstName, "Amina");
  assert.equal(valid.lastName, "Diallo");

  const withRole = registerSchema.safeParse({
    firstName: "Amina",
    lastName: "Diallo",
    email: "amina@example.com",
    password: "CorrectHorse1",
    confirmPassword: "CorrectHorse1",
    role: "ADMIN",
  });
  assert.equal(withRole.success, false);

  const mismatch = registerSchema.safeParse({
    firstName: "Amina",
    lastName: "Diallo",
    email: "amina@example.com",
    password: "CorrectHorse1",
    confirmPassword: "CorrectHorse2",
  });
  assert.equal(mismatch.success, false);

  const password72Bytes = `Aa1${"é".repeat(34)}a`;
  assert.equal(Buffer.byteLength(password72Bytes, "utf8"), 72);
  assert.equal(
    registerSchema.safeParse({
      firstName: "Amina",
      lastName: "Diallo",
      email: "amina@example.com",
      password: password72Bytes,
      confirmPassword: password72Bytes,
    }).success,
    true,
  );

  const password73Bytes = `Aa1${"é".repeat(35)}`;
  assert.equal(Buffer.byteLength(password73Bytes, "utf8"), 73);
  assert.equal(
    registerSchema.safeParse({
      firstName: "Amina",
      lastName: "Diallo",
      email: "amina@example.com",
      password: password73Bytes,
      confirmPassword: password73Bytes,
    }).success,
    false,
  );

  assert.equal(
    registerSchema.safeParse({
      firstName: "Ami\nna",
      lastName: "Diallo",
      email: "amina@example.com",
      password: "CorrectHorse1",
      confirmPassword: "CorrectHorse1",
    }).success,
    false,
  );
});

test("login, forgot et reset : objets stricts et formats", () => {
  assert.equal(
    loginSchema.safeParse({ email: "USER@Example.com", password: "x" }).success,
    true,
  );
  assert.equal(
    loginSchema.safeParse({
      email: "user@example.com",
      password: "x",
      role: "ADMIN",
    }).success,
    false,
  );
  assert.equal(
    loginSchema.safeParse({
      email: "user@example.com",
      password: "é".repeat(37),
    }).success,
    false,
  );

  const forgot = forgotPasswordSchema.parse({ email: " Test@Example.COM " });
  assert.equal(forgot.email, "test@example.com");

  const token = "a".repeat(43);
  const reset = resetPasswordSchema.safeParse({
    token,
    password: "NewCorrectHorse2",
    confirmPassword: "NewCorrectHorse2",
  });
  assert.equal(reset.success, true);
  assert.equal(
    resetPasswordSchema.safeParse({
      token: "short",
      password: "NewCorrectHorse2",
      confirmPassword: "NewCorrectHorse2",
    }).success,
    false,
  );
  assert.equal(
    resetPasswordSchema.safeParse({
      token,
      password: "NewCorrectHorse2",
      confirmPassword: "NewCorrectHorse3",
    }).success,
    false,
  );
});

test("JWT access et refresh : claims, types, secrets et durées", () => {
  const userId = randomUUID();
  const access = signAccessToken(userId, "ADMIN");
  const decodedAccess = jwt.decode(access.token) as Record<string, unknown>;

  assert.equal(decodedAccess.sub, userId);
  assert.equal(decodedAccess.role, "ADMIN");
  assert.equal(decodedAccess.tokenType, "access");
  assert.equal(decodedAccess.iss, env.JWT_ISSUER);
  assert.equal(decodedAccess.aud, env.JWT_AUDIENCE);
  assert.equal(typeof decodedAccess.jti, "string");
  assert.equal(ACCESS_TOKEN_TTL_SECONDS, 900);
  assert.deepEqual(verifyAccessToken(access.token), {
    userId,
    role: "ADMIN",
  });

  const secondAccess = signAccessToken(userId, "ADMIN");
  const secondDecoded = jwt.decode(secondAccess.token) as Record<string, unknown>;
  assert.notEqual(decodedAccess.jti, secondDecoded.jti);

  const sessionId = randomUUID();
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000);
  const refresh = signRefreshToken(userId, sessionId, expiresAt);
  const decodedRefresh = jwt.decode(refresh.token) as Record<string, unknown>;

  assert.equal(decodedRefresh.sub, userId);
  assert.equal(decodedRefresh.sid, sessionId);
  assert.equal(decodedRefresh.tokenType, "refresh");
  assert.equal(decodedRefresh.role, undefined);
  assert.equal(REFRESH_TOKEN_TTL_SECONDS, 7 * 24 * 60 * 60);
  assert.deepEqual(verifyRefreshToken(refresh.token), {
    userId,
    sessionId,
  });

  assertApiError(
    () => verifyAccessToken(refresh.token),
    "INVALID_TOKEN",
    401,
  );
  assertApiError(
    () => verifyRefreshToken(access.token),
    "INVALID_REFRESH_TOKEN",
    401,
  );
  assertApiError(
    () => verifyAccessToken(`${access.token}a`),
    "INVALID_TOKEN",
    401,
  );

  const wrongSecret = jwt.sign(
    { role: "CUSTOMER", tokenType: "access" },
    "x".repeat(32),
    {
      algorithm: "HS256",
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      subject: userId,
      jwtid: randomUUID(),
      expiresIn: 60,
    },
  );
  assertApiError(() => verifyAccessToken(wrongSecret), "INVALID_TOKEN", 401);

  const wrongIssuer = jwt.sign(
    { role: "CUSTOMER", tokenType: "access" },
    env.JWT_ACCESS_SECRET,
    {
      algorithm: "HS256",
      issuer: "another-api",
      audience: env.JWT_AUDIENCE,
      subject: userId,
      jwtid: randomUUID(),
      expiresIn: 60,
    },
  );
  assertApiError(() => verifyAccessToken(wrongIssuer), "INVALID_TOKEN", 401);

  const expired = jwt.sign(
    {
      role: "CUSTOMER",
      tokenType: "access",
      exp: Math.floor(Date.now() / 1000) - 60,
    },
    env.JWT_ACCESS_SECRET,
    {
      algorithm: "HS256",
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      subject: userId,
      jwtid: randomUUID(),
    },
  );
  assertApiError(() => verifyAccessToken(expired), "INVALID_TOKEN", 401);
});

test("hash de jeton, comparaison en temps constant et parsing des durées", () => {
  assert.equal(durationToSeconds("15m"), 900);
  assert.equal(durationToSeconds("7d"), 604800);
  assert.equal(durationToSeconds("30s"), 30);
  assert.throws(() => durationToSeconds("15 minutes"));

  const hash = hashToken("token-value");
  assert.equal(hash.length, 64);
  assert.equal(hash, hashToken("token-value"));
  assert.equal(hashToken("token-value"), hashToken("token-value"));
  assert.notEqual(hash, hashToken("token-value-2"));
  assert.equal(constantTimeEqual(hash, hashToken("token-value")), true);
  assert.equal(constantTimeEqual(hash, hashToken("token-value-2")), false);
  assert.equal(constantTimeEqual("a", "aa"), false);
});

test("contrôle d'origine CSRF", () => {
  assert.equal(isAllowedRequestOrigin(env.CORS_ORIGIN, undefined), true);
  assert.equal(
    isAllowedRequestOrigin(undefined, `${env.CORS_ORIGIN}/login`),
    true,
  );
  assert.equal(isAllowedRequestOrigin("null", undefined), false);
  assert.equal(isAllowedRequestOrigin("http://evil.example", undefined), false);
  assert.equal(isAllowedRequestOrigin(undefined, undefined), false);
  assert.equal(
    isAllowedRequestOrigin(undefined, "http://evil.example/path"),
    false,
  );
  assert.equal(
    isAllowedRequestOrigin(
      env.CORS_ORIGIN,
      "http://evil.example/path",
    ),
    true,
  );
});

test("authorize : RBAC, permissions et absence de détail de politique", () => {
  const unauthenticated = runAuthorize(undefined, { roles: ["ADMIN"] });
  assert.ok(unauthenticated instanceof ApiError);
  assert.equal(unauthenticated.statusCode, 401);
  assert.equal(unauthenticated.code, "AUTH_REQUIRED");

  const forbiddenRole = runAuthorize("CUSTOMER", { roles: ["ADMIN"] });
  assert.ok(forbiddenRole instanceof ApiError);
  assert.equal(forbiddenRole.statusCode, 403);
  assert.equal(forbiddenRole.code, "FORBIDDEN");
  assert.equal(forbiddenRole.details, undefined);

  assert.equal(runAuthorize("ADMIN", { roles: ["ADMIN"] }), undefined);

  const forbiddenPermission = runAuthorize("CUSTOMER", {
    permissions: ["accounts:manage"],
  });
  assert.ok(forbiddenPermission instanceof ApiError);
  assert.equal(forbiddenPermission.statusCode, 403);
  assert.equal(forbiddenPermission.details, undefined);

  assert.equal(
    runAuthorize("ADMIN", { permissions: ["accounts:manage"] }),
    undefined,
  );
  assert.equal(
    runAuthorize("ADMIN", { permissions: ["orders:deliver"] }),
    undefined,
  );
  assert.equal(
    runAuthorize("DELIVERY_DRIVER", { permissions: ["orders:deliver"] }),
    undefined,
  );
  assert.ok(
    runAuthorize("DELIVERY_DRIVER", { permissions: ["accounts:manage"] }),
  );
});
