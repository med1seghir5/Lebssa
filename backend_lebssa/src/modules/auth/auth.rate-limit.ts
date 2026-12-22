import { rateLimit, type Options, type RateLimitRequestHandler } from "express-rate-limit";
import { rateLimitHandler } from "../../middlewares/rate-limit-handler";
import { createRateLimitStore } from "../../middlewares/rate-limit-store";

const AUTH_WINDOW_MS = 15 * 60 * 1000;

function createAuthLimiter(
  limit: number,
  prefix: string,
  options: Partial<Options> = {},
): RateLimitRequestHandler {
  // fail-closed : une panne Redis renvoie 503 au lieu de désactiver la protection.
  const store = createRateLimitStore({ prefix, failClosed: true });

  return rateLimit({
    windowMs: AUTH_WINDOW_MS,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: rateLimitHandler,
    ...(store ? { store } : {}),
    ...options,
  });
}

export const authRateLimit = {
  register: createAuthLimiter(10, "auth:register"),
  login: createAuthLimiter(10, "auth:login", { skipSuccessfulRequests: true }),
  refresh: createAuthLimiter(60, "auth:refresh"),
  logout: createAuthLimiter(30, "auth:logout"),
  forgotPassword: createAuthLimiter(5, "auth:forgot-password"),
  resetPassword: createAuthLimiter(10, "auth:reset-password"),
};
