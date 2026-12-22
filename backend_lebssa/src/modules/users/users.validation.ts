// Auth & Roles — schémas Zod du module users (comptes, rôles & permissions).
import { z } from "zod";
import { paginationQuerySchema } from "../../utils/pagination";
import { emptyToUndefined, searchQuerySchema } from "../../utils/validation";
import {
  emailSchema,
  nameSchema,
  passwordSchema,
} from "../auth/auth.validation";

export const userRoleSchema = z.enum(["CUSTOMER", "ADMIN", "DELIVERY_DRIVER"]);

export const listUsersQuerySchema = paginationQuerySchema.extend({
  search: searchQuerySchema,
  role: emptyToUndefined(userRoleSchema),
});

export const createUserSchema = z.strictObject({
  firstName: nameSchema,
  lastName: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  role: userRoleSchema.default("CUSTOMER"),
});

export const updateUserSchema = z
  .strictObject({
    firstName: nameSchema.optional(),
    lastName: nameSchema.optional(),
    email: emailSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, "At least one field is required");

export const updateUserRoleSchema = z.strictObject({ role: userRoleSchema });

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
