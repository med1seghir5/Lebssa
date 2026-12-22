// Auth & Roles — contrôleurs HTTP du module auth (req → service → utils/api-response).
import type { RequestHandler } from "express";
import { getAuth } from "../../middlewares/authenticate";
import { getValidated } from "../../middlewares/validate";
import { ApiError, sendSuccess } from "../../utils/api-response";
import {
  clearAuthCookies,
  extractAuthCookie,
  setAuthCookies,
} from "./auth.cookies";
import {
  forgotPassword,
  getCurrentUser,
  loginUser,
  logoutSession,
  refreshTokens,
  registerUser,
  resetPassword,
} from "./auth.service";
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from "./auth.validation";

export const register: RequestHandler = async (_req, res) => {
  const input = getValidated<RegisterInput>(res, "body");
  const result = await registerUser(input);
  sendSuccess(res, result, 201);
};

export const login: RequestHandler = async (_req, res) => {
  const input = getValidated<LoginInput>(res, "body");
  const result = await loginUser(input);

  setAuthCookies(res, result.tokens);
  sendSuccess(res, {
    user: result.user,
    accessTokenExpiresAt: result.tokens.accessExpiresAt.toISOString(),
  });
};

export const me: RequestHandler = async (req, res) => {
  const auth = getAuth(req);
  const user = await getCurrentUser(auth.userId);
  sendSuccess(res, { user });
};

export const refresh: RequestHandler = async (req, res) => {
  const token = extractAuthCookie(req, "refreshToken");
  if (!token) {
    clearAuthCookies(res);
    throw ApiError.unauthorized(
      "INVALID_REFRESH_TOKEN",
      "Invalid or expired refresh token",
    );
  }

  try {
    const result = await refreshTokens(token);
    setAuthCookies(res, result.tokens);
    sendSuccess(res, {
      user: result.user,
      accessTokenExpiresAt: result.tokens.accessExpiresAt.toISOString(),
    });
  } catch (error) {
    if (error instanceof ApiError && error.code === "INVALID_REFRESH_TOKEN") {
      clearAuthCookies(res);
    }
    throw error;
  }
};

export const logout: RequestHandler = async (req, res) => {
  const token = extractAuthCookie(req, "refreshToken");

  try {
    await logoutSession(token);
  } finally {
    clearAuthCookies(res);
  }

  sendSuccess(res, { message: "Logged out successfully" });
};

export const forgotPasswordHandler: RequestHandler = async (_req, res) => {
  const input = getValidated<ForgotPasswordInput>(res, "body");
  await forgotPassword(input.email);
  sendSuccess(res, {
    message: "If an account exists with this email, a reset link will be sent.",
  });
};

export const resetPasswordHandler: RequestHandler = async (_req, res) => {
  const input = getValidated<ResetPasswordInput>(res, "body");
  await resetPassword(input.token, input.password);
  clearAuthCookies(res);
  sendSuccess(res, { message: "Password has been reset. Please log in again." });
};
