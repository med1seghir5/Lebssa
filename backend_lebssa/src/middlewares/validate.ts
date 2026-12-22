import type { RequestHandler, Response } from "express";
import type { ZodType } from "zod";
import { ApiError } from "../utils/api-response";
import { formatZodIssues } from "../utils/validation";

export type ValidationTarget = "body" | "params" | "query" | "headers";

/** Schémas Zod à appliquer à une ou plusieurs parties de la requête. */
export interface ValidationSchemas {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
  headers?: ZodType;
}

/** Données validées (et transformées par Zod), stockées dans `res.locals.validated`. */
export interface ValidatedData {
  body?: unknown;
  params?: unknown;
  query?: unknown;
  headers?: unknown;
}

const VALIDATION_TARGETS = ["body", "params", "query", "headers"] as const;

/**
 * Valide body / params / query / headers avec des schémas Zod avant d'atteindre
 * le contrôleur. Les cibles sont testées dans cet ordre et la première en échec
 * produit une erreur 400 `VALIDATION_ERROR` (`details: [{ path, message }]`).
 *
 * - `body` et `params` : la donnée parsée remplace `req.body` / `req.params`.
 * - `query` : `req.query` est en lecture seule avec Express 5 — la donnée parsée
 *   (coercition, valeurs par défaut, clés inconnues retirées) n'existe que via
 *   `getValidated(res, "query")`.
 * - `headers` : `req.headers` n'est jamais muté — utiliser `getValidated(res, "headers")`.
 *
 * Les contrôleurs lisent toujours la donnée validée via `getValidated`.
 */
export const validate =
  (schemas: ValidationSchemas): RequestHandler =>
  (req, res, next) => {
    const validated: ValidatedData = {};

    for (const target of VALIDATION_TARGETS) {
      const schema = schemas[target];
      if (!schema) continue;

      const result = schema.safeParse(req[target]);
      if (!result.success) {
        next(
          ApiError.badRequest(
            "VALIDATION_ERROR",
            `Invalid request ${target}`,
            formatZodIssues(result.error),
          ),
        );
        return;
      }

      validated[target] = result.data;
      if (target === "body" || target === "params") {
        (req as unknown as Record<string, unknown>)[target] = result.data;
      }
    }

    res.locals.validated = validated;
    next();
  };

/** Récupère dans un contrôleur la donnée validée par le middleware `validate`. */
export function getValidated<T>(res: Response, target: ValidationTarget): T {
  const validated = res.locals.validated as ValidatedData | undefined;
  const data = validated?.[target];
  if (data === undefined) {
    throw ApiError.internal(
      "VALIDATION_MISSING",
      `No validated "${target}" found on the request`,
    );
  }
  return data as T;
}
