import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import * as authController from "./auth.controller";
import { authRateLimit } from "./auth.rate-limit";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "./auth.validation";

/**
 * Auth & Roles — routes d'authentification.
 *
 * Endpoints :
 *   POST /api/auth/register
 *   POST /api/auth/login
 *   GET  /api/auth/me            (authenticate)
 *   POST /api/auth/refresh
 *   POST /api/auth/logout
 *   POST /api/auth/forgot-password
 *   POST /api/auth/reset-password
 */
export const authRouter = Router();

authRouter.post(
  "/register",
  authRateLimit.register,
  validate({ body: registerSchema }),
  authController.register,
);

authRouter.post(
  "/login",
  authRateLimit.login,
  validate({ body: loginSchema }),
  authController.login,
);

authRouter.get("/me", authenticate, authController.me);

authRouter.post("/refresh", authRateLimit.refresh, authController.refresh);

authRouter.post("/logout", authRateLimit.logout, authController.logout);

authRouter.post(
  "/forgot-password",
  authRateLimit.forgotPassword,
  validate({ body: forgotPasswordSchema }),
  authController.forgotPasswordHandler,
);

authRouter.post(
  "/reset-password",
  authRateLimit.resetPassword,
  validate({ body: resetPasswordSchema }),
  authController.resetPasswordHandler,
);
