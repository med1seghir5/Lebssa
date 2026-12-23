import { ApiError } from "./api-client";

/**
 * Traduit une erreur du Backend API en message lisible à partir d'une table
 * code stable → message localisé ; repli sur `fallback` (jamais de détail brut).
 */
export function apiErrorMessage(
  error: unknown,
  messages: Readonly<Record<string, string | undefined>>,
  fallback: string,
): string {
  if (!ApiError.isApiError(error)) {
    return fallback;
  }
  return messages[error.code] ?? (error.status === 403 ? messages.FORBIDDEN : undefined) ?? fallback;
}
