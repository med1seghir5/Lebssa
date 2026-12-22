import { Router } from "express";
import { authenticate, optionalAuthenticate } from "../../middlewares/authenticate";
import { authorize } from "../../middlewares/authorize";
import { validate } from "../../middlewares/validate";
import { idOrSlugParamSchema, idParamSchema } from "../../utils/validation";
import * as categoriesController from "./categories.controller";
import {
  createCategorySchema,
  listCategoriesQuerySchema,
  updateCategorySchema,
} from "./categories.validation";

/**
 * Catalog — module `categories` : catégories d'articles.
 *
 * Endpoints :
 *   GET    /api/categories      (public : catégories visibles, ordre position puis nom ;
 *                                Admin connecté : `?includeHidden=true` inclut les masquées)
 *   GET    /api/categories/:id  (public : par UUID ou slug, visible seulement ; Admin : tout)
 *   POST   /api/categories      (Admin — catalog:manage)
 *   PATCH  /api/categories/:id  (Admin — catalog:manage)
 *   DELETE /api/categories/:id  (Admin — catalog:manage)
 */
export const categoriesRouter = Router();

categoriesRouter.get(
  "/",
  optionalAuthenticate,
  validate({ query: listCategoriesQuerySchema }),
  categoriesController.list,
);

categoriesRouter.get(
  "/:id",
  optionalAuthenticate,
  validate({ params: idOrSlugParamSchema }),
  categoriesController.get,
);

categoriesRouter.post(
  "/",
  authenticate,
  authorize({ permissions: ["catalog:manage"] }),
  validate({ body: createCategorySchema }),
  categoriesController.create,
);

categoriesRouter.patch(
  "/:id",
  authenticate,
  authorize({ permissions: ["catalog:manage"] }),
  validate({ params: idParamSchema, body: updateCategorySchema }),
  categoriesController.update,
);

categoriesRouter.delete(
  "/:id",
  authenticate,
  authorize({ permissions: ["catalog:manage"] }),
  validate({ params: idParamSchema }),
  categoriesController.remove,
);
