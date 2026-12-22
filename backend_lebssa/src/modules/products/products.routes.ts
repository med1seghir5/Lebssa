import { Router } from "express";
import { authenticate, optionalAuthenticate } from "../../middlewares/authenticate";
import { authorize } from "../../middlewares/authorize";
import { validate } from "../../middlewares/validate";
import { idOrSlugParamSchema, idParamSchema } from "../../utils/validation";
import * as productsController from "./products.controller";
import {
  createProductSchema,
  listProductsQuerySchema,
  productImageParamSchema,
  updateProductSchema,
} from "./products.validation";

/**
 * Catalog — module `products` : articles, recherche & filtres, images produits.
 * Seul module autorisé à appeler Cloudinary (via `integrations/cloudinary`).
 *
 * Endpoints :
 *   GET    /api/products                 (public : PUBLISHED ; `?search=`, `?category=<slug|id>`, `?sort=`, pagination ;
 *                                         Admin connecté : `?status=DRAFT|PUBLISHED|ARCHIVED|all`)
 *   GET    /api/products/:id             (public : par UUID ou slug ; Admin : tout statut)
 *   POST   /api/products                 (Admin — catalog:manage)
 *   PATCH  /api/products/:id             (Admin — catalog:manage)
 *   DELETE /api/products/:id             (Admin — catalog:manage)
 *   POST   /api/products/:id/images      (Admin — catalog:manage ; multipart `images`, Cloudinary)
 *   DELETE /api/products/:id/images/:imageId (Admin — catalog:manage)
 */
export const productsRouter = Router();

const adminCatalog = [authenticate, authorize({ permissions: ["catalog:manage"] })];

productsRouter.get(
  "/",
  optionalAuthenticate,
  validate({ query: listProductsQuerySchema }),
  productsController.list,
);

productsRouter.get(
  "/:id",
  optionalAuthenticate,
  validate({ params: idOrSlugParamSchema }),
  productsController.get,
);

productsRouter.post(
  "/",
  ...adminCatalog,
  validate({ body: createProductSchema }),
  productsController.create,
);

productsRouter.patch(
  "/:id",
  ...adminCatalog,
  validate({ params: idParamSchema, body: updateProductSchema }),
  productsController.update,
);

productsRouter.delete(
  "/:id",
  ...adminCatalog,
  validate({ params: idParamSchema }),
  productsController.remove,
);

productsRouter.post(
  "/:id/images",
  ...adminCatalog,
  validate({ params: idParamSchema }),
  productsController.uploadImages,
  productsController.addImages,
);

productsRouter.delete(
  "/:id/images/:imageId",
  ...adminCatalog,
  validate({ params: productImageParamSchema }),
  productsController.removeImage,
);
