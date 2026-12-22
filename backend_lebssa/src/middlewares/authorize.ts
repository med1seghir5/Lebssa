import type { RequestHandler } from "express";
import {
  ROLE_PERMISSIONS,
  type Permission,
  type UserRole,
} from "../modules/auth/auth.types";
import { ApiError } from "../utils/api-response";

export interface AuthorizeOptions {
  /** Rôles autorisés : l'un d'eux suffit. */
  roles?: readonly UserRole[];
  /** Permissions exigées : toutes doivent être accordées au rôle. */
  permissions?: readonly Permission[];
}

/**
 * Vérifie rôle / permission côté serveur (à placer après `authenticate`).
 * La seule autorité est le Backend API : les gardes de routes du frontend ne
 * sont qu'un confort.
 */
export const authorize =
  ({ roles, permissions }: AuthorizeOptions): RequestHandler =>
  (req, _res, next) => {
    const auth = req.auth;
    if (!auth) {
      next(ApiError.unauthorized("AUTH_REQUIRED", "Authentication required"));
      return;
    }

    if (roles && !roles.includes(auth.role)) {
      next(ApiError.forbidden("FORBIDDEN", "Insufficient permissions"));
      return;
    }

    if (permissions) {
      const granted = ROLE_PERMISSIONS[auth.role] ?? [];
      const allowed = permissions.every((permission) => granted.includes(permission));
      if (!allowed) {
        next(ApiError.forbidden("FORBIDDEN", "Insufficient permissions"));
        return;
      }
    }

    next();
  };
