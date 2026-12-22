import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate";
import { authorize } from "../../middlewares/authorize";
import { validate } from "../../middlewares/validate";
import * as inventoryController from "./inventory.controller";
import {
  listInventoryQuerySchema,
  productInventoryParamSchema,
  updateInventorySchema,
} from "./inventory.validation";

/**
 * Inventory — quantités en stock & ruptures. Seul module à modifier le stock.
 * Le stock est décrémenté à la confirmation de commande (appelé par `cart`).
 *
 * Endpoints :
 *   GET   /api/inventory                     (Admin — inventory:manage ; `?search=`, pagination)
 *   PATCH /api/inventory/:productId          (Admin — inventory:manage ; `{ variants: [{ variantId, stock }] }`)
 */
export const inventoryRouter = Router();

const adminInventory = [authenticate, authorize({ permissions: ["inventory:manage"] })];

inventoryRouter.get(
  "/",
  ...adminInventory,
  validate({ query: listInventoryQuerySchema }),
  inventoryController.list,
);

inventoryRouter.patch(
  "/:productId",
  ...adminInventory,
  validate({ params: productInventoryParamSchema, body: updateInventorySchema }),
  inventoryController.update,
);
