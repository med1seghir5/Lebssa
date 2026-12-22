import type { Request, RequestHandler } from "express";
import { extractAuthCookie } from "../modules/auth/auth.cookies";
import { verifyAccessToken } from "../modules/auth/auth.tokens";
import type { AuthContext } from "../modules/auth/auth.types";
import { ApiError } from "../utils/api-response";

/** Lit le JWT access dans le cookie httpOnly posé par l'API. */
export function extractAccessToken(req: Request): string | null {
  return extractAuthCookie(req, "accessToken");
}

/**
 * Vérifie le JWT access (cookie httpOnly) et attache `req.auth`.
 * À placer avant `authorize` sur chaque route protégée.
 */
export const authenticate: RequestHandler = (req, _res, next) => {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      throw ApiError.unauthorized("AUTH_REQUIRED", "Authentication required");
    }

    req.auth = verifyAccessToken(token);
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
export const optionalAuthenticate: RequestHandler = (req, _res, next) => {
  const token = extractAccessToken(req);
  if (!token) {
    next();
    return;
  }

  try {
    req.auth = verifyAccessToken(token);
  } catch {
    req.auth = undefined;
  }
  next();
};

/** Récupère le contexte d'auth dans un contrôleur (après `authenticate`). */
export function getAuth(req: Request): AuthContext {
  if (!req.auth) {
    throw ApiError.unauthorized("AUTH_REQUIRED", "Authentication required");
  }
  return req.auth;
}
