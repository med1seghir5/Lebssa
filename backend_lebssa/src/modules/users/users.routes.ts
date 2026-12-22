import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate";
import { authorize } from "../../middlewares/authorize";
import { validate } from "../../middlewares/validate";
import { idParamSchema } from "../../utils/validation";
import * as usersController from "./users.controller";
import {
  createUserSchema,
  listUsersQuerySchema,
  updateUserRoleSchema,
  updateUserSchema,
} from "./users.validation";

/**
 * Auth & Roles — module `users` : comptes, rôles & permissions (Admin uniquement).
 *
 * Endpoints (authenticate + authorize, permission `accounts:manage`) :
 *   GET    /api/users             (`?search=`, `?role=`, pagination)
 *   GET    /api/users/:id
 *   POST   /api/users
 *   PATCH  /api/users/:id
 *   PATCH  /api/users/:id/role
 *   DELETE /api/users/:id
 */
export const usersRouter = Router();

const adminAccounts = [authenticate, authorize({ permissions: ["accounts:manage"] })];

usersRouter.get(
  "/",
  ...adminAccounts,
  validate({ query: listUsersQuerySchema }),
  usersController.list,
);

usersRouter.get(
  "/:id",
  ...adminAccounts,
  validate({ params: idParamSchema }),
  usersController.get,
);

usersRouter.post(
  "/",
  ...adminAccounts,
  validate({ body: createUserSchema }),
  usersController.create,
);

usersRouter.patch(
  "/:id",
  ...adminAccounts,
  validate({ params: idParamSchema, body: updateUserSchema }),
  usersController.update,
);

usersRouter.patch(
  "/:id/role",
  ...adminAccounts,
  validate({ params: idParamSchema, body: updateUserRoleSchema }),
  usersController.updateRole,
);

usersRouter.delete(
  "/:id",
  ...adminAccounts,
  validate({ params: idParamSchema }),
  usersController.remove,
);
