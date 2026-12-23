import type { Response } from "express";

/** Enveloppe de réponse en cas de succès. */
export interface ApiSuccessBody<T> {
  success: true;
  data: T;
}

/** Enveloppe de réponse en cas d'erreur. */
export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

/**
 * Erreur applicative : porte le statut HTTP, un code stable et un message.
 * Levée dans les services / middlewares, convertie en réponse JSON uniforme
 * par `middlewares/error-handler.ts`.
 */
export class ApiError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  static badRequest(code: string, message: string, details?: unknown): ApiError {
    return new ApiError(400, code, message, details);
  }

  static unauthorized(code: string, message: string): ApiError {
    return new ApiError(401, code, message);
  }

  static forbidden(code: string, message: string, details?: unknown): ApiError {
    return new ApiError(403, code, message, details);
  }

  static notFound(code: string, message: string): ApiError {
    return new ApiError(404, code, message);
  }

  static conflict(code: string, message: string, details?: unknown): ApiError {
    return new ApiError(409, code, message, details);
  }

  static tooManyRequests(code: string, message: string): ApiError {
    return new ApiError(429, code, message);
  }

  static internal(code: string, message: string): ApiError {
    return new ApiError(500, code, message);
  }

  static serviceUnavailable(code: string, message: string): ApiError {
    return new ApiError(503, code, message);
  }
}

/** Garde de type : vrai pour `ApiError` et toutes ses sous-classes. */
export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/**
 * Cache navigateur des lectures publiques du Catalog : réponse personnalisée
 * (Admin : brouillons, catégories masquées) jamais mise en cache ; lecture
 * publique servie par le cache HTTP pendant 30 s puis revalidée en arrière-plan.
 */
export function setCatalogCacheHeaders(res: Response, isAdmin: boolean): void {
  res.setHeader(
    "Cache-Control",
    isAdmin ? "no-store" : "private, max-age=30, stale-while-revalidate=120",
  );
}

/** Envoie une réponse JSON de succès (`{ success: true, data }`). */
export function sendSuccess<T>(res: Response, data: T, statusCode = 200): void {
  const body: ApiSuccessBody<T> = { success: true, data };
  res.status(statusCode).json(body);
}

/** Envoie une réponse JSON d'erreur (`{ success: false, error }`). */
export function sendError(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details?: unknown,
): void {
  const body: ApiErrorBody = {
    success: false,
    error: details === undefined ? { code, message } : { code, message, details },
  };
  res.status(statusCode).json(body);
}
