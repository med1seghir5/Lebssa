import { z } from "zod";
import type { UsersPage } from "@/types/admin";
import type { User, UserRole } from "@/types/auth";

export const USER_ROLES = ["CUSTOMER", "ADMIN", "DELIVERY_DRIVER"] as const;

const userSchema = z.object({
  id: z.string().catch(""),
  firstName: z.string().catch(""),
  lastName: z.string().catch(""),
  email: z.string().catch(""),
  role: z.enum(USER_ROLES).catch("CUSTOMER"),
  createdAt: z.string().catch(""),
});

const usersPageSchema = z.object({
  items: z.array(userSchema).catch([]),
  total: z.number().catch(0),
  page: z.number().catch(1),
  pageSize: z.number().catch(20),
  totalPages: z.number().catch(1),
});

/** `GET /api/users` (Admin) : page paginée de comptes publics. */
export function parseUsersPage(payload: unknown): UsersPage {
  const parsed = usersPageSchema.safeParse(payload);
  if (parsed.success) {
    return parsed.data;
  }
  return { items: [], total: 0, page: 1, pageSize: 20, totalPages: 1 };
}

/** `POST/PATCH /api/users` : compte seul ou enveloppé (`{ user }`). */
export function parseUser(payload: unknown): User {
  const source =
    payload && typeof payload === "object" && "user" in payload
      ? (payload as { user: unknown }).user
      : payload;
  return userSchema.parse(source);
}

export interface AccountFormMessages {
  required: string;
  email: string;
  nameMax: string;
  passwordMin: string;
  passwordMax: string;
  passwordPolicy: string;
}

/** Longueur en octets UTF-8 (la politique backend raisonne en octets). */
function utf8Length(value: string): number {
  return new TextEncoder().encode(value).length;
}

function nameField(messages: AccountFormMessages) {
  return z.string().trim().min(1, messages.required).max(100, messages.nameMax);
}

function emailField(messages: AccountFormMessages) {
  return z
    .string()
    .trim()
    .min(1, messages.required)
    .pipe(z.email(messages.email));
}

function passwordField(messages: AccountFormMessages) {
  return z.string().superRefine((value, ctx) => {
    const bytes = utf8Length(value);
    if (bytes < 8) {
      ctx.addIssue({ code: "custom", message: messages.passwordMin });
      return;
    }
    if (bytes > 72) {
      ctx.addIssue({ code: "custom", message: messages.passwordMax });
      return;
    }
    if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/[0-9]/.test(value)) {
      ctx.addIssue({ code: "custom", message: messages.passwordPolicy });
    }
  });
}

const roleField = z.enum(USER_ROLES);

/** Création d'un compte par un Admin — miroir de `createUserSchema` backend. */
export function createAccountSchema(messages: AccountFormMessages) {
  return z.object({
    firstName: nameField(messages),
    lastName: nameField(messages),
    email: emailField(messages),
    password: passwordField(messages),
    role: roleField,
  });
}

/** Modification d'un compte (sans mot de passe) — miroir de `updateUserSchema` + rôle. */
export function createAccountUpdateSchema(messages: AccountFormMessages) {
  return z.object({
    firstName: nameField(messages),
    lastName: nameField(messages),
    email: emailField(messages),
    role: roleField,
  });
}

export type AccountFormValues = z.infer<ReturnType<typeof createAccountSchema>>;
export type AccountUpdateFormValues = z.infer<ReturnType<typeof createAccountUpdateSchema>>;
export type { UserRole };
