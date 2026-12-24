// Cart & Checkout — cookie httpOnly du panier invité (jeton opaque 256 bits).
import type { CookieOptions, Request, Response } from "express";
import { env } from "../../config/env";

export const GUEST_CART_COOKIE = "lebassti_cart";

const GUEST_TOKEN_PATTERN = /^[a-f0-9]{64}$/;
const GUEST_CART_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

function baseOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    // Cross-site en production (front Vercel ↔ API Render) : SameSite=None exige Secure.
    sameSite: env.NODE_ENV === "production" ? "none" : "lax",
    path: "/api",
  };
}

export function extractGuestCartToken(req: Request): string | null {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const value = cookies?.[GUEST_CART_COOKIE];
  return typeof value === "string" && GUEST_TOKEN_PATTERN.test(value) ? value : null;
}

export function setGuestCartCookie(res: Response, token: string): void {
  res.cookie(GUEST_CART_COOKIE, token, {
    ...baseOptions(),
    maxAge: GUEST_CART_MAX_AGE_MS,
  });
}

export function clearGuestCartCookie(res: Response): void {
  res.cookie(GUEST_CART_COOKIE, "", {
    ...baseOptions(),
    maxAge: 0,
    expires: new Date(0),
  });
}
