import type { RequestHandler } from "express";
import { env } from "../config/env";
import { ApiError } from "../utils/api-response";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const ALLOWED_ORIGIN = new URL(env.CORS_ORIGIN).origin;

function extractOrigin(value: string): string | null {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function isAllowedRequestOrigin(
  originHeader: string | undefined,
  refererHeader: string | undefined,
): boolean {
  if (originHeader) {
    return extractOrigin(originHeader) === ALLOWED_ORIGIN;
  }
  if (refererHeader) {
    return extractOrigin(refererHeader) === ALLOWED_ORIGIN;
  }
  return false;
}

/**
 * Protection CSRF pour les routes utilisant les cookies d'authentification :
 * les méthodes non sûres exigent une origine strictement autorisée.
 */
export const csrfProtection: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method) || isAllowedRequestOrigin(req.get("origin"), req.get("referer"))) {
    next();
    return;
  }

  next(ApiError.forbidden("CSRF_REJECTED", "Invalid request origin"));
};
