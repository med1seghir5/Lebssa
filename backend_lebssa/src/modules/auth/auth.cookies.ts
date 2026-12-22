import type { CookieOptions, Request, Response } from "express";
import { env } from "../../config/env";
import {
  AUTH_COOKIES,
  AUTH_COOKIE_PATHS,
  type IssuedAuthTokens,
} from "./auth.types";

function baseCookieOptions(path: string): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    // Cross-site en production (front Vercel ↔ API Render) : SameSite=None exige Secure.
    sameSite: env.NODE_ENV === "production" ? "none" : "lax",
    path,
  };
}

function cookieMaxAge(expiresAt: Date): number {
  return Math.max(0, expiresAt.getTime() - Date.now());
}

export function setAuthCookies(res: Response, tokens: IssuedAuthTokens): void {
  res.cookie(AUTH_COOKIES.accessToken, tokens.accessToken, {
    ...baseCookieOptions(AUTH_COOKIE_PATHS.accessToken),
    maxAge: cookieMaxAge(tokens.accessExpiresAt),
  });

  res.cookie(AUTH_COOKIES.refreshToken, tokens.refreshToken, {
    ...baseCookieOptions(AUTH_COOKIE_PATHS.refreshToken),
    maxAge: cookieMaxAge(tokens.refreshExpiresAt),
  });
}

function clearCookie(res: Response, name: string, path: string): void {
  res.cookie(name, "", {
    ...baseCookieOptions(path),
    maxAge: 0,
    expires: new Date(0),
  });
}

export function clearAuthCookies(res: Response): void {
  clearCookie(res, AUTH_COOKIES.accessToken, AUTH_COOKIE_PATHS.accessToken);
  clearCookie(res, AUTH_COOKIES.refreshToken, AUTH_COOKIE_PATHS.refreshToken);
}

export function extractAuthCookie(
  req: Request,
  cookieName: keyof typeof AUTH_COOKIES,
): string | null {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const value = cookies?.[AUTH_COOKIES[cookieName]];
  return typeof value === "string" && value.length > 0 ? value : null;
}
