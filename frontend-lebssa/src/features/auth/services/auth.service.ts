import { apiRequest } from "@/lib/api-client";
import type { AuthSessionPayload, User } from "@/types/auth";

export interface RegisterInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface ResetPasswordInput {
  token: string;
  password: string;
  confirmPassword: string;
}

/** Appels du module Auth & Roles — cookies httpOnly portés par `api-client`. */
export const authService = {
  register(input: RegisterInput) {
    return apiRequest<{ user: User }>("/auth/register", { method: "POST", body: input });
  },

  login(input: LoginInput) {
    return apiRequest<AuthSessionPayload>("/auth/login", { method: "POST", body: input });
  },

  me(signal?: AbortSignal) {
    return apiRequest<{ user: User }>("/auth/me", { signal });
  },

  logout() {
    return apiRequest<{ message: string }>("/auth/logout", { method: "POST" });
  },

  forgotPassword(email: string) {
    return apiRequest<{ message: string }>("/auth/forgot-password", {
      method: "POST",
      body: { email },
    });
  },

  resetPassword(input: ResetPasswordInput) {
    return apiRequest<{ message: string }>("/auth/reset-password", {
      method: "POST",
      body: input,
    });
  },
};
