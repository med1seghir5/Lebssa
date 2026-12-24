// Auth & Roles — types du module auth (rôles, permissions, jetons, contexte de requête).

// Rôles applicatifs (acteurs C4 : User, Admin, Delivery Driver).
// Ne jamais réintroduire « Guest » ni « Super Admin ».
export const USER_ROLES = ["CUSTOMER", "ADMIN", "DELIVERY_DRIVER"] as const;
export type UserRole = (typeof USER_ROLES)[number];

// Permissions fines vérifiées par le middleware `authorize`.
export const PERMISSIONS = [
  "accounts:manage", // Admin — comptes, rôles & permissions (Auth & Roles)
  "catalog:manage", // Admin — articles & catégories (Catalog)
  "orders:manage", // Admin — commandes clients (Order Management)
  "inventory:manage", // Admin — quantités en stock (Inventory)
  "dashboard:read", // Admin — statistiques revenus & stock (Dashboard & Analytics)
  "orders:deliver", // Delivery Driver — mise à jour du statut après livraison
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Permissions accordées par rôle — l'Admin (super admin) dispose de tous les privilèges. */
export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  CUSTOMER: [],
  ADMIN: PERMISSIONS,
  DELIVERY_DRIVER: ["orders:deliver"],
};

/** Noms des cookies httpOnly portant les jetons (jamais localStorage / sessionStorage côté front). */
export const AUTH_COOKIES = {
  accessToken: "lebassti_access_token",
  refreshToken: "lebassti_refresh_token",
} as const;

/** Chemins restreints des cookies : l'access token ne circule que sous /api, le refresh sous /api/auth. */
export const AUTH_COOKIE_PATHS = {
  accessToken: "/api",
  refreshToken: "/api/auth",
} as const;

export const AUTH_TOKEN_TYPES = {
  access: "access",
  refresh: "refresh",
} as const;

/** Fenêtre pendant laquelle un ancien refresh token est toléré comme requête concurrente. */
export const AUTH_REFRESH_CONCURRENCY_GRACE_MS = 10_000;

/** Claims portés par le JWT access. */
export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  tokenType: typeof AUTH_TOKEN_TYPES.access;
}

/** Claims portés par le JWT refresh. */
export interface RefreshTokenPayload {
  sub: string;
  sid: string;
  tokenType: typeof AUTH_TOKEN_TYPES.refresh;
}

/** Contexte d'authentification attaché à la requête par le middleware `authenticate`. */
export interface AuthContext {
  userId: string;
  role: UserRole;
}

/** Données publiques d'un compte — jamais de hash ni de champ interne. */
export interface PublicUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

/** Jetons émis par le service, destinés aux cookies httpOnly. */
export interface IssuedAuthTokens {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: Date;
  refreshExpiresAt: Date;
}

export interface LoginResult {
  user: PublicUser;
  tokens: IssuedAuthTokens;
}

declare global {
  namespace Express {
    interface Request {
      /** Renseigné par `authenticate` après vérification du JWT access. */
      auth?: AuthContext;
    }
  }
}
