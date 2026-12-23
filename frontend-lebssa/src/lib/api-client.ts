import { siteConfig } from "@/config/site";
import type { ApiErrorEnvelope, ApiSuccessEnvelope } from "@/types/api";

const API_BASE = `${siteConfig.apiUrl}/api`;

/** Erreur normalisée du Backend API (statut HTTP, code stable, message). */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static isApiError(error: unknown): error is ApiError {
    return error instanceof ApiError;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  /** Corps JSON sérialisé automatiquement, ou `FormData` envoyé tel quel (upload). */
  body?: unknown;
  /** Empêche la tentative de rafraîchissement de session sur 401 (évite les boucles). */
  skipAuthRefresh?: boolean;
}

let refreshInFlight: Promise<boolean> | null = null;

/** Routes d'authentification qui ne doivent jamais déclencher de rafraîchissement en boucle. */
const NO_REFRESH_PREFIXES = [
  "/auth/refresh",
  "/auth/login",
  "/auth/register",
  "/auth/logout",
  "/auth/forgot-password",
  "/auth/reset-password",
];

/**
 * Rafraîchit la session via le cookie httpOnly de refresh (un seul appel concurrent :
 * le backend fait tourner le refresh token et refuse deux rotations simultanées).
 */
function refreshSession(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = apiRequest<unknown>("/auth/refresh", {
      method: "POST",
      skipAuthRefresh: true,
    })
      .then(() => true)
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

function isErrorEnvelope(value: unknown): value is ApiErrorEnvelope {
  return (
    typeof value === "object" &&
    value !== null &&
    "success" in value &&
    (value as { success?: unknown }).success === false
  );
}

function isSuccessEnvelope<T>(value: unknown): value is ApiSuccessEnvelope<T> {
  return (
    typeof value === "object" &&
    value !== null &&
    "success" in value &&
    (value as { success?: unknown }).success === true
  );
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

/**
 * Point d'entrée unique vers le Backend API.
 * Cookies httpOnly portés par `credentials: "include"`, enveloppe `{ success, data | error }`.
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { body, skipAuthRefresh = false, headers, ...init } = options;
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(body !== undefined && !isFormData ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new ApiError(0, "NETWORK_ERROR", "Unable to reach the server");
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = await parseBody(response);

  if (!response.ok) {
    if (
      response.status === 401 &&
      !skipAuthRefresh &&
      !NO_REFRESH_PREFIXES.some((prefix) => path.startsWith(prefix))
    ) {
      const refreshed = await refreshSession();
      if (refreshed) {
        return apiRequest<T>(path, { ...options, skipAuthRefresh: true });
      }
    }

    if (isErrorEnvelope(payload)) {
      throw new ApiError(
        response.status,
        payload.error.code,
        payload.error.message,
        payload.error.details,
      );
    }

    throw new ApiError(response.status, "HTTP_ERROR", `Request failed with status ${response.status}`);
  }

  if (isSuccessEnvelope<T>(payload)) {
    return payload.data;
  }

  return payload as T;
}

/** Vrai quand l'erreur signifie « endpoint absent ou non déployé » (module squelette). */
export function isUnavailableError(error: unknown): boolean {
  return ApiError.isApiError(error) && (error.status === 404 || error.status === 501);
}

export function isNotFoundError(error: unknown): boolean {
  return ApiError.isApiError(error) && error.status === 404;
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}
