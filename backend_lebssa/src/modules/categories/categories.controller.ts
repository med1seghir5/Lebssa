// Catalog — contrôleurs HTTP du module categories (req → service → utils/api-response).
import type { Request, RequestHandler } from "express";
import { getValidated } from "../../middlewares/validate";
import { sendSuccess, setCatalogCacheHeaders } from "../../utils/api-response";
import type { IdOrSlugParam, IdParam } from "../../utils/validation";
import * as categoriesService from "./categories.service";
import type {
  CreateCategoryInput,
  ListCategoriesQuery,
  UpdateCategoryInput,
} from "./categories.validation";

function isAdminRequest(req: Request): boolean {
  return req.auth?.role === "ADMIN";
}

export const list: RequestHandler = async (req, res) => {
  const query = getValidated<ListCategoriesQuery>(res, "query");
  const admin = isAdminRequest(req);
  setCatalogCacheHeaders(res, admin);
  sendSuccess(res, await categoriesService.listCategories({ includeHidden: admin && query.includeHidden === true }));
};

export const get: RequestHandler = async (req, res) => {
  const { id } = getValidated<IdOrSlugParam>(res, "params");
  const admin = isAdminRequest(req);
  setCatalogCacheHeaders(res, admin);
  sendSuccess(res, await categoriesService.getCategory(id, { includeHidden: admin }));
};

export const create: RequestHandler = async (_req, res) => {
  const input = getValidated<CreateCategoryInput>(res, "body");
  sendSuccess(res, await categoriesService.createCategory(input), 201);
};

export const update: RequestHandler = async (_req, res) => {
  const { id } = getValidated<IdParam>(res, "params");
  const input = getValidated<UpdateCategoryInput>(res, "body");
  sendSuccess(res, await categoriesService.updateCategory(id, input));
};

export const remove: RequestHandler = async (_req, res) => {
  const { id } = getValidated<IdParam>(res, "params");
  await categoriesService.deleteCategory(id);
  sendSuccess(res, { message: "Category deleted" });
};
