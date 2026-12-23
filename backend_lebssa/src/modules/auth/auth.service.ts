// Auth & Roles — logique métier : comptes, sessions, rotation des jetons,
// réinitialisation de mot de passe et accès Prisma.
import { randomBytes, randomUUID } from "node:crypto";
import { env } from "../../config/env";
import { prisma } from "../../config/database";
import { ApiError } from "../../utils/api-response";
import { isPrismaError } from "../../utils/prisma-errors";
import { sendPasswordResetEmail } from "../notifications/notifications.service";
import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  verifyPassword,
} from "./auth.password";
import {
  REFRESH_TOKEN_TTL_SECONDS,
  constantTimeEqual,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "./auth.tokens";
import {
  AUTH_REFRESH_CONCURRENCY_GRACE_MS,
  type IssuedAuthTokens,
  type LoginResult,
  type PublicUser,
  type UserRole,
} from "./auth.types";
import {
  normalizeEmail,
  type LoginInput,
  type RegisterInput,
} from "./auth.validation";

const publicUserSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  role: true,
  createdAt: true,
} as const;

interface SessionRecord {
  id: string;
  userId: string;
  refreshTokenHash: string;
  previousTokenHash: string | null;
  previousRotatedAt: Date | null;
  expiresAt: Date;
  revokedAt: Date | null;
}

interface SessionWithUser extends SessionRecord {
  user: PublicUser & { deactivatedAt: Date | null };
}

const sessionUserSelect = { ...publicUserSelect, deactivatedAt: true } as const;

function withoutAccountState(user: PublicUser & { deactivatedAt?: Date | null }): PublicUser {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function invalidCredentials(): ApiError {
  return ApiError.unauthorized("INVALID_CREDENTIALS", "Invalid email or password");
}

function invalidRefreshToken(): ApiError {
  return ApiError.unauthorized("INVALID_REFRESH_TOKEN", "Invalid or expired refresh token");
}

function invalidResetToken(): ApiError {
  return ApiError.badRequest("INVALID_RESET_TOKEN", "Invalid or expired reset token");
}

function refreshConflict(): ApiError {
  return ApiError.conflict("REFRESH_CONFLICT", "Refresh already in progress");
}

function isActiveSession(session: SessionRecord, now: Date): boolean {
  return session.revokedAt === null && session.expiresAt.getTime() > now.getTime();
}

function isWithinRotationGrace(
  session: SessionRecord,
  presentedHash: string,
  now: Date,
): boolean {
  if (session.previousTokenHash === null || session.previousRotatedAt === null) {
    return false;
  }
  if (!constantTimeEqual(presentedHash, session.previousTokenHash)) {
    return false;
  }

  const elapsed = now.getTime() - session.previousRotatedAt.getTime();
  return elapsed >= 0 && elapsed <= AUTH_REFRESH_CONCURRENCY_GRACE_MS;
}

async function revokeForReuse(sessionId: string, now: Date): Promise<void> {
  await prisma.session.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: now, revokedReason: "REFRESH_TOKEN_REUSE" },
  });
}

function toLoginResult(user: PublicUser, tokens: IssuedAuthTokens): LoginResult {
  return { user, tokens };
}

export async function registerUser(input: RegisterInput): Promise<{ user: PublicUser }> {
  const passwordHash = await hashPassword(input.password);

  try {
    const user = await prisma.user.create({
      data: {
        firstName: input.firstName,
        lastName: input.lastName,
        email: normalizeEmail(input.email),
        passwordHash,
        role: "CUSTOMER",
      },
      select: publicUserSelect,
    });

    return { user };
  } catch (error) {
    if (isPrismaError(error, "P2002")) {
      throw ApiError.conflict(
        "EMAIL_ALREADY_REGISTERED",
        "An account with this email already exists",
      );
    }
    throw error;
  }
}

export async function loginUser(input: LoginInput): Promise<LoginResult> {
  const email = normalizeEmail(input.email);
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      ...publicUserSelect,
      passwordHash: true,
      deactivatedAt: true,
    },
  });

  const candidateHash = user?.passwordHash ?? DUMMY_PASSWORD_HASH;
  const passwordMatches = await verifyPassword(input.password, candidateHash);

  if (!user || user.deactivatedAt !== null || !passwordMatches) {
    throw invalidCredentials();
  }

  const now = new Date();
  const sessionId = randomUUID();
  const sessionExpiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_SECONDS * 1000);

  const accessToken = signAccessToken(user.id, user.role, now);
  const refreshToken = signRefreshToken(user.id, sessionId, sessionExpiresAt, now);

  await prisma.session.create({
    data: {
      id: sessionId,
      userId: user.id,
      refreshTokenHash: hashToken(refreshToken.token),
      expiresAt: sessionExpiresAt,
    },
  });

  const publicUser: PublicUser = {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role as UserRole,
    createdAt: user.createdAt,
  };

  return toLoginResult(publicUser, {
    accessToken: accessToken.token,
    refreshToken: refreshToken.token,
    accessExpiresAt: accessToken.expiresAt,
    refreshExpiresAt: sessionExpiresAt,
  });
}

export async function getCurrentUser(userId: string): Promise<PublicUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: sessionUserSelect,
  });

  if (!user || user.deactivatedAt !== null) {
    throw ApiError.unauthorized("AUTH_REQUIRED", "Authentication required");
  }

  return withoutAccountState(user);
}

export async function refreshTokens(rawRefreshToken: string): Promise<LoginResult> {
  const claims = verifyRefreshToken(rawRefreshToken);
  const now = new Date();

  const session = (await prisma.session.findUnique({
    where: { id: claims.sessionId },
    select: {
      id: true,
      userId: true,
      refreshTokenHash: true,
      previousTokenHash: true,
      previousRotatedAt: true,
      expiresAt: true,
      revokedAt: true,
      user: { select: sessionUserSelect },
    },
  })) as SessionWithUser | null;

  if (
    !session ||
    session.userId !== claims.userId ||
    session.user.deactivatedAt !== null ||
    !isActiveSession(session, now)
  ) {
    throw invalidRefreshToken();
  }

  const presentedHash = hashToken(rawRefreshToken);

  if (!constantTimeEqual(presentedHash, session.refreshTokenHash)) {
    if (isWithinRotationGrace(session, presentedHash, now)) {
      throw refreshConflict();
    }

    await revokeForReuse(session.id, now);
    throw invalidRefreshToken();
  }

  const nextExpiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_SECONDS * 1000);
  const nextAccessToken = signAccessToken(session.userId, session.user.role, now);
  const nextRefreshToken = signRefreshToken(
    session.userId,
    session.id,
    nextExpiresAt,
    now,
  );
  const nextRefreshHash = hashToken(nextRefreshToken.token);

  const rotated = await prisma.session.updateMany({
    where: {
      id: session.id,
      userId: claims.userId,
      refreshTokenHash: session.refreshTokenHash,
      revokedAt: null,
      expiresAt: { gt: now },
    },
    data: {
      refreshTokenHash: nextRefreshHash,
      previousTokenHash: session.refreshTokenHash,
      previousRotatedAt: now,
      expiresAt: nextExpiresAt,
    },
  });

  if (rotated.count === 1) {
    return toLoginResult(withoutAccountState(session.user), {
      accessToken: nextAccessToken.token,
      refreshToken: nextRefreshToken.token,
      accessExpiresAt: nextAccessToken.expiresAt,
      refreshExpiresAt: nextExpiresAt,
    });
  }

  const latest = (await prisma.session.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      userId: true,
      refreshTokenHash: true,
      previousTokenHash: true,
      previousRotatedAt: true,
      expiresAt: true,
      revokedAt: true,
    },
  })) as SessionRecord | null;

  if (
    !latest ||
    latest.userId !== claims.userId ||
    !isActiveSession(latest, now)
  ) {
    throw invalidRefreshToken();
  }

  if (isWithinRotationGrace(latest, presentedHash, now)) {
    throw refreshConflict();
  }

  if (!constantTimeEqual(presentedHash, latest.refreshTokenHash)) {
    await revokeForReuse(latest.id, now);
  }

  throw invalidRefreshToken();
}

export async function logoutSession(rawRefreshToken: string | null): Promise<void> {
  if (!rawRefreshToken) {
    return;
  }

  let claims: { userId: string; sessionId: string };
  try {
    claims = verifyRefreshToken(rawRefreshToken);
  } catch {
    return;
  }

  const now = new Date();
  const session = await prisma.session.findUnique({
    where: { id: claims.sessionId },
    select: {
      id: true,
      userId: true,
      refreshTokenHash: true,
      revokedAt: true,
      expiresAt: true,
    },
  });

  if (
    !session ||
    session.userId !== claims.userId ||
    session.revokedAt !== null ||
    session.expiresAt.getTime() <= now.getTime()
  ) {
    return;
  }

  if (!constantTimeEqual(hashToken(rawRefreshToken), session.refreshTokenHash)) {
    return;
  }

  await prisma.session.updateMany({
    where: {
      id: session.id,
      userId: claims.userId,
      refreshTokenHash: session.refreshTokenHash,
      revokedAt: null,
    },
    data: { revokedAt: now, revokedReason: "LOGOUT" },
  });
}

export async function forgotPassword(email: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { email: normalizeEmail(email) },
    select: { id: true, firstName: true, email: true },
  });

  if (!user) {
    return;
  }

  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + env.PASSWORD_RESET_TOKEN_TTL_MINUTES * 60 * 1000,
  );

  await prisma.passwordResetToken.upsert({
    where: { userId: user.id },
    create: {
      userId: user.id,
      tokenHash,
      expiresAt,
      createdAt: now,
    },
    update: {
      tokenHash,
      expiresAt,
      usedAt: null,
      createdAt: now,
    },
  });

  const resetUrl = new URL("/reset-password", env.FRONTEND_URL);
  resetUrl.searchParams.set("token", rawToken);

  void sendPasswordResetEmail({
    to: user.email,
    firstName: user.firstName,
    resetUrl: resetUrl.toString(),
    expiresInMinutes: env.PASSWORD_RESET_TOKEN_TTL_MINUTES,
  }).catch((error: unknown) => {
    const errorName = error instanceof Error ? error.name : "UnknownError";
    console.error(`[auth] Failed to send password reset email (${errorName})`);
  });
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const passwordHash = await hashPassword(newPassword);
  const tokenHash = hashToken(token);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const resetToken = await tx.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, expiresAt: true, usedAt: true },
    });

    if (
      !resetToken ||
      resetToken.usedAt !== null ||
      resetToken.expiresAt.getTime() <= now.getTime()
    ) {
      throw invalidResetToken();
    }

    const consumed = await tx.passwordResetToken.updateMany({
      where: {
        id: resetToken.id,
        usedAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now },
    });

    if (consumed.count !== 1) {
      throw invalidResetToken();
    }

    await tx.user.update({
      where: { id: resetToken.userId },
      data: { passwordHash },
    });

    await tx.session.updateMany({
      where: { userId: resetToken.userId, revokedAt: null },
      data: { revokedAt: now, revokedReason: "PASSWORD_RESET" },
    });
  });
}

