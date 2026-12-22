// Inventory — contrôleurs HTTP du module inventory (req → service → utils/api-response).
import type { RequestHandler } from "express";
import { getValidated } from "../../middlewares/validate";
import { sendSuccess } from "../../utils/api-response";
import * as inventoryService from "./inventory.service";
import type {
  ListInventoryQuery,
  ProductInventoryParam,
  UpdateInventoryInput,
} from "./inventory.validation";

export const list: RequestHandler = async (_req, res) => {
  const query = getValidated<ListInventoryQuery>(res, "query");
  sendSuccess(res, await inventoryService.listInventory(query));
};

export const update: RequestHandler = async (_req, res) => {
  const { productId } = getValidated<ProductInventoryParam>(res, "params");
  const input = getValidated<UpdateInventoryInput>(res, "body");
  sendSuccess(res, await inventoryService.updateInventory(productId, input));
};
