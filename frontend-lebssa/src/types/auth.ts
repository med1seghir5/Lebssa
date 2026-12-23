/** Rôles applicatifs (acteurs C4 : User, Admin, Delivery Driver). */
export type UserRole = "CUSTOMER" | "ADMIN" | "DELIVERY_DRIVER";

/** Compte public renvoyé par `/api/auth/*` — jamais de hash ni de champ interne. */
export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthSessionPayload {
  user: User;
  accessTokenExpiresAt: string;
}
