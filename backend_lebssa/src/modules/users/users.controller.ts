// Auth & Roles — contrôleurs HTTP du module users (req → service → utils/api-response).
import type { RequestHandler } from "express";
import { getValidated } from "../../middlewares/validate";
import { sendSuccess } from "../../utils/api-response";
import type { IdParam } from "../../utils/validation";
import * as usersService from "./users.service";
import type {
  CreateUserInput,
  ListUsersQuery,
  UpdateUserInput,
  UpdateUserRoleInput,
} from "./users.validation";

export const list: RequestHandler = async (_req, res) => {
  const query = getValidated<ListUsersQuery>(res, "query");
  sendSuccess(res, await usersService.listUsers(query));
};

export const get: RequestHandler = async (_req, res) => {
  const { id } = getValidated<IdParam>(res, "params");
  sendSuccess(res, await usersService.getUser(id));
};

export const create: RequestHandler = async (_req, res) => {
  const input = getValidated<CreateUserInput>(res, "body");
  sendSuccess(res, await usersService.createUser(input), 201);
};

export const update: RequestHandler = async (_req, res) => {
  const { id } = getValidated<IdParam>(res, "params");
  const input = getValidated<UpdateUserInput>(res, "body");
  sendSuccess(res, await usersService.updateUser(id, input));
};

export const updateRole: RequestHandler = async (_req, res) => {
  const { id } = getValidated<IdParam>(res, "params");
  const input = getValidated<UpdateUserRoleInput>(res, "body");
  sendSuccess(res, await usersService.updateUserRole(id, input));
};

export const remove: RequestHandler = async (_req, res) => {
  const { id } = getValidated<IdParam>(res, "params");
  await usersService.deleteUser(id);
  sendSuccess(res, { message: "User deleted" });
};
