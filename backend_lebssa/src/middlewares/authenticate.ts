import type { Request, RequestHandler } from "express";
import { prisma } from "../config/database";
import { extractAuthCookie } from "../modules/auth/auth.cookies";
import { verifyAccessToken } from "../modules/auth/auth.tokens";
import type { AuthContext } from "../modules/auth/auth.types";
import { ApiError } from "../utils/api-response";

/** Lit le JWT access dans le cookie httpOnly posé par l'API. */
export function extractAccessToken(req: Request): string | null {
  return extractAuthCookie(req, "accessToken");
}

/**
 * Relit le compte en base : un compte supprimé, désactivé ou dont le rôle a
 * changé n'a plus d'accès avec un access token encore valide (rôle à jour).
 */
async function resolveActiveUser(userId: string): Promise<AuthContext | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, deactivatedAt: true },
  });
  if (!user || user.deactivatedAt !== null) {
    return null;
  }
  return { userId: user.id, role: user.role };
}

/**
 * Vérifie le JWT access (cookie httpOnly) puis l'état du compte, et attache
 * `req.auth` (rôle courant). À placer avant `authorize` sur chaque route protégée.
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      throw ApiError.unauthorized("AUTH_REQUIRED", "Authentication required");
    }

    const claims = verifyAccessToken(token);
    const auth = await resolveActiveUser(claims.userId);
    if (!auth) {
      throw ApiError.unauthorized("AUTH_REQUIRED", "Authentication required");
    }

    req.auth = auth;
    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Authentification facultative : attache `req.auth` si un access token valide
 * est présent, sinon laisse la requête anonyme (jamais d'erreur). Réservée aux
 * routes publiques qui enrichissent la réponse pour un administrateur connecté
 * (ex. consultation d'un article en brouillon) — `authorize` reste obligatoire
 * avant toute opération protégée.
 */
export const optionalAuthenticate: RequestHandler = async (req, _res, next) => {
  const token = extractAccessToken(req);
  if (!token) {
    next();
    return;
  }

  let claims: AuthContext;
  try {
    claims = verifyAccessToken(token);
  } catch {
    req.auth = undefined;
    next();
    return;
  }

  try {
    req.auth = (await resolveActiveUser(claims.userId)) ?? undefined;
    next();
  } catch (error) {
    next(error);
  }
};

/** Récupère le contexte d'auth dans un contrôleur (après `authenticate`). */
export function getAuth(req: Request): AuthContext {
  if (!req.auth) {
    throw ApiError.unauthorized("AUTH_REQUIRED", "Authentication required");
  }
  return req.auth;
}
