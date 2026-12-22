// Conversion des erreurs Prisma connues en erreurs métier (`ApiError`).
import { ConflictError, ResourceNotFoundError } from "../errors/domain-errors";
import { ApiError } from "./api-response";

/** Extrait le code d'erreur Prisma (`P2002`, `P2025`, …) s'il existe. */
export function getPrismaErrorCode(error: unknown): string | null {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === "string" ? code : null;
  }
  return null;
}

export function isPrismaError(error: unknown, ...codes: string[]): boolean {
  const code = getPrismaErrorCode(error);
  return code !== null && codes.includes(code);
}

export interface PrismaErrorMapping {
  /** Code métier pour une contrainte unique (P2002). */
  conflictCode?: string;
  conflictMessage?: string;
  conflictDetails?: unknown;
  /** Ressource nommée pour un enregistrement introuvable (P2025). */
  notFoundResource?: string;
}

/**
 * Renvoie une `ApiError` pour les codes Prisma connus, sinon l'erreur d'origine.
 * Usage : `catch (error) { throw mapPrismaError(error, { conflictCode: "…" }); }`
 *
 * Codes traités : P2002 (contrainte unique), P2003 (clé étrangère), P2025
 * (enregistrement introuvable), P2034 (conflit de transaction), P2000 (valeur
 * trop longue pour une colonne) et P1001/P1002/P1008/P1017 (base injoignable).
 */
export function mapPrismaError(error: unknown, mapping: PrismaErrorMapping = {}): unknown {
  switch (getPrismaErrorCode(error)) {
    case "P2002":
      return new ConflictError(
        mapping.conflictCode ?? "CONFLICT",
        mapping.conflictMessage ?? "Resource already exists",
        mapping.conflictDetails,
      );
    case "P2003":
      return new ConflictError(
        "RELATED_RESOURCE_CONFLICT",
        "Operation conflicts with related records",
      );
    case "P2025":
      return new ResourceNotFoundError(mapping.notFoundResource ?? "Resource");
    case "P2034":
      return new ConflictError(
        "TRANSACTION_CONFLICT",
        "Concurrent modification detected, please retry",
      );
    case "P2000":
      // Valeur trop longue pour une colonne : donnée invalide, pas erreur serveur.
      return ApiError.badRequest("INVALID_VALUE", "Invalid value for one of the provided fields");
    case "P1001":
    case "P1002":
    case "P1008":
    case "P1017":
      // Base injoignable, délai dépassé ou connexion fermée.
      return ApiError.serviceUnavailable("SERVICE_UNAVAILABLE", "Service temporarily unavailable");
    default:
      return error;
  }
}
