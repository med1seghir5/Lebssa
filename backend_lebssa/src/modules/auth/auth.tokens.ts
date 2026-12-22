import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../../config/env";
import { ApiError } from "../../utils/api-response";
import {
  AUTH_TOKEN_TYPES,
  USER_ROLES,
  type AuthContext,
  type UserRole,
} from "./auth.types";

const DURATION_MULTIPLIERS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 60 * 60,
  d: 24 * 60 * 60,
};

/** Convertit une durée `15m`, `7d`, etc. en secondes. */
export function durationToSeconds(duration: string): number {
  const match = /^(\d+)([smhd])$/.exec(duration);
  if (!match) {
    throw new Error(`Invalid JWT duration: ${duration}`);
  }

  const amount = Number(match[1]);
  const unit = match[2];
  const multiplier = unit ? DURATION_MULTIPLIERS[unit] : undefined;
  const seconds = multiplier === undefined ? Number.NaN : amount * multiplier;

  if (!Number.isSafeInteger(seconds) || seconds <= 0) {
    throw new Error(`Invalid JWT duration: ${duration}`);
  }

  return seconds;
}

export const ACCESS_TOKEN_TTL_SECONDS = durationToSeconds(env.JWT_ACCESS_EXPIRES_IN);
export const REFRESH_TOKEN_TTL_SECONDS = durationToSeconds(env.JWT_REFRESH_EXPIRES_IN);

const accessTokenClaimsSchema = z.object({
  sub: z.uuid(),
  role: z.enum(USER_ROLES),
  tokenType: z.literal(AUTH_TOKEN_TYPES.access),
  jti: z.uuid(),
});

const refreshTokenClaimsSchema = z.object({
  sub: z.uuid(),
  sid: z.uuid(),
  tokenType: z.literal(AUTH_TOKEN_TYPES.refresh),
  jti: z.uuid(),
});

function signToken(
  secret: string,
  subject: string,
  payload: Record<string, unknown>,
  expiresInSeconds: number,
): string {
  return jwt.sign(payload, secret, {
    algorithm: "HS256",
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    subject,
    jwtid: randomUUID(),
    expiresIn: expiresInSeconds,
  });
}

export function signAccessToken(
  userId: string,
  role: UserRole,
  now: Date = new Date(),
): { token: string; expiresAt: Date } {
  const token = signToken(
    env.JWT_ACCESS_SECRET,
    userId,
    { role, tokenType: AUTH_TOKEN_TYPES.access },
    ACCESS_TOKEN_TTL_SECONDS,
  );

  return {
    token,
    expiresAt: new Date(now.getTime() + ACCESS_TOKEN_TTL_SECONDS * 1000),
  };
}

export function signRefreshToken(
  userId: string,
  sessionId: string,
  expiresAt: Date,
  now: Date = new Date(),
): { token: string; expiresAt: Date } {
  const remainingSeconds = Math.floor((expiresAt.getTime() - now.getTime()) / 1000);
  if (remainingSeconds <= 0) {
    throw new Error("Refresh token expiration must be in the future");
  }

  const token = signToken(
    env.JWT_REFRESH_SECRET,
    userId,
    { sid: sessionId, tokenType: AUTH_TOKEN_TYPES.refresh },
    remainingSeconds,
  );

  return { token, expiresAt };
}

function verifyJwt(token: string, secret: string): jwt.JwtPayload {
  const decoded = jwt.verify(token, secret, {
    algorithms: ["HS256"],
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });

  if (typeof decoded === "string") {
    throw new Error("Unexpected JWT payload");
  }

  return decoded;
}

export function verifyAccessToken(token: string): AuthContext {
  try {
    const decoded = verifyJwt(token, env.JWT_ACCESS_SECRET);
    const parsed = accessTokenClaimsSchema.safeParse(decoded);
    if (!parsed.success) {
      throw new Error("Invalid access token claims");
    }
    return { userId: parsed.data.sub, role: parsed.data.role };
  } catch {
    throw ApiError.unauthorized("INVALID_TOKEN", "Invalid or expired access token");
  }
}

export function verifyRefreshToken(token: string): { userId: string; sessionId: string } {
  try {
    const decoded = verifyJwt(token, env.JWT_REFRESH_SECRET);
    const parsed = refreshTokenClaimsSchema.safeParse(decoded);
    if (!parsed.success) {
      throw new Error("Invalid refresh token claims");
    }
    return { userId: parsed.data.sub, sessionId: parsed.data.sid };
  } catch {
    throw ApiError.unauthorized("INVALID_REFRESH_TOKEN", "Invalid or expired refresh token");
  }
}

/** Hash SHA-256 hexadécimal d'un jeton ou d'un jeton de reset. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Comparaison en temps constant de deux hash/chaînes. */
export function constantTimeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, "utf8");
  const rightBuffer = Buffer.from(right, "utf8");
  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }
  return timingSafeEqual(leftBuffer, rightBuffer);
}
