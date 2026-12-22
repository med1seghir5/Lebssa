// Erreurs métier — sous-classes d'`ApiError` (statut HTTP + code stable).
// Converties en réponse JSON uniforme par `middlewares/error-handler.ts`.
import { ApiError } from "../utils/api-response";

export class ResourceNotFoundError extends ApiError {
  constructor(resource: string, code = "NOT_FOUND") {
    super(404, code, `${resource} not found`);
    this.name = "ResourceNotFoundError";
  }
}

export class ForbiddenError extends ApiError {
  constructor(code = "FORBIDDEN", message = "Insufficient permissions") {
    super(403, code, message);
    this.name = "ForbiddenError";
  }
}

export class ConflictError extends ApiError {
  constructor(code: string, message: string, details?: unknown) {
    super(409, code, message, details);
    this.name = "ConflictError";
  }
}

export class ValidationError extends ApiError {
  constructor(code: string, message: string, details?: unknown) {
    super(400, code, message, details);
    this.name = "ValidationError";
  }
}

export class InsufficientStockError extends ApiError {
  constructor(details?: unknown) {
    super(409, "INSUFFICIENT_STOCK", "Insufficient stock", details);
    this.name = "InsufficientStockError";
  }
}

export class InvalidOrderStatusError extends ApiError {
  constructor(message = "Invalid order status transition") {
    super(409, "INVALID_ORDER_STATUS", message);
    this.name = "InvalidOrderStatusError";
  }
}
