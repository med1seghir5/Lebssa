import type { ErrorRequestHandler, Request, RequestHandler } from "express";
import { ZodError } from "zod";
import { env } from "../config/env";
import { isApiError, sendError } from "../utils/api-response";
import { mapPrismaError } from "../utils/prisma-errors";
import { formatZodIssues } from "../utils/validation";

/** Route inconnue → 404 JSON uniforme. */
export const notFoundHandler: RequestHandler = (req, res) => {
  sendError(res, 404, "NOT_FOUND", `Route not found: ${req.method} ${req.path}`);
};

/** Réponse d'erreur prête à envoyer (statut HTTP + champs du corps). */
export interface ErrorResponse {
  status: number;
  code: string;
  message: string;
  details?: unknown;
}

export interface ErrorMappingOptions {
  /** En production, le message des erreurs 500 inattendues est masqué. */
  production: boolean;
}

const INTERNAL_MESSAGE = "Internal server error";

/** Traduit les erreurs body-parser (express.json / urlencoded) en réponses client. */
function bodyParserErrorResponse(error: unknown): ErrorResponse | null {
  if (!(error instanceof Error)) {
    return null;
  }

  const type = (error as Error & { type?: unknown }).type;

  switch (type) {
    case "entity.too.large":
      return { status: 413, code: "PAYLOAD_TOO_LARGE", message: "Request payload too large" };
    case "entity.parse.failed":
      return { status: 400, code: "INVALID_JSON", message: "Malformed JSON payload" };
    case "charset.unsupported":
    case "encoding.unsupported":
      return {
        status: 415,
        code: "UNSUPPORTED_MEDIA_TYPE",
        message: "Unsupported request encoding",
      };
    default:
      return null;
  }
}

/**
 * Convertit toute erreur en réponse HTTP uniforme : ApiError (et sous-classes
 * métier), ZodError, erreurs body-parser, erreurs Prisma connues, puis 500.
 * Fonction pure : la branche production / développement est testable sans
 * dépendre de l'objet `env` figé.
 */
export function mapErrorToResponse(error: unknown, options: ErrorMappingOptions): ErrorResponse {
  if (isApiError(error)) {
    return {
      status: error.statusCode,
      code: error.code,
      message: error.message,
      details: error.details,
    };
  }

  if (error instanceof ZodError) {
    return {
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid request data",
      details: formatZodIssues(error),
    };
  }

  const bodyParserResponse = bodyParserErrorResponse(error);
  if (bodyParserResponse) {
    return bodyParserResponse;
  }

  const mappedPrismaError = mapPrismaError(error);
  if (isApiError(mappedPrismaError)) {
    return {
      status: mappedPrismaError.statusCode,
      code: mappedPrismaError.code,
      message: mappedPrismaError.message,
      details: mappedPrismaError.details,
    };
  }

  return {
    status: 500,
    code: "INTERNAL_ERROR",
    message:
      options.production || !(error instanceof Error) ? INTERNAL_MESSAGE : error.message,
  };
}

/**
 * Journalise les réponses 5xx (placeholder `console.error` — remplacé par le
 * logger structuré au Prompt 22). Jamais de corps de requête, cookie ni en-tête.
 */
function logServerError(error: unknown, req: Request, response: ErrorResponse): void {
  if (response.status < 500) {
    return;
  }

  try {
    console.error("[error]", {
      method: req.method,
      path: req.path,
      status: response.status,
      code: response.code,
      error,
    });
  } catch {
    // Le logging ne doit jamais empêcher l'envoi de la réponse.
  }
}

/**
 * Gestionnaire d'erreurs centralisé : toute erreur produit une réponse JSON
 * uniforme (`{ success: false, error: { code, message, details? } }`).
 * En production, aucun détail interne (message, stack) n'est exposé pour les
 * erreurs 500 inattendues ; les stack traces ne sont jamais renvoyées.
 */
export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const response = mapErrorToResponse(error, {
    production: env.NODE_ENV === "production",
  });
  logServerError(error, req, response);

  try {
    sendError(res, response.status, response.code, response.message, response.details);
  } catch {
    // Détails non sérialisables ou erreur d'écriture : réponse littérale minimale.
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: INTERNAL_MESSAGE },
      });
    } else {
      res.end();
    }
  }
};
