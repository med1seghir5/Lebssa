import { ApiError } from "@/lib/api-client";
import type { Dictionary } from "@/i18n/dictionaries/fr";

/**
 * Traduit une erreur du Backend API en message lisible (codes stables du module auth).
 */
export function getAuthErrorMessage(
  error: unknown,
  errors: Dictionary["auth"]["errors"],
): string {
  if (!ApiError.isApiError(error)) {
    return errors.generic;
  }

  switch (error.code) {
    case "INVALID_CREDENTIALS":
      return errors.invalidCredentials;
    case "EMAIL_ALREADY_REGISTERED":
      return errors.emailTaken;
    case "RATE_LIMITED":
      return errors.rateLimited;
    default:
      return errors.generic;
  }
}
