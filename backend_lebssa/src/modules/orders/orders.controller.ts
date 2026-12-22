// Order Management — contrôleurs HTTP du module orders (req → service → utils/api-response).
import type { RequestHandler } from "express";
import { getAuth } from "../../middlewares/authenticate";
import { getValidated } from "../../middlewares/validate";
import { sendSuccess } from "../../utils/api-response";
import type { IdParam } from "../../utils/validation";
import * as ordersService from "./orders.service";
import type {
  DeliveryUpdateInput,
  DispatchOrderInput,
  UpdateOrderStatusInput,
} from "./orders.validation";

export const list: RequestHandler = async (req, res) => {
  sendSuccess(res, await ordersService.listOrders(getAuth(req)));
};

export const get: RequestHandler = async (req, res) => {
  const { id } = getValidated<IdParam>(res, "params");
  sendSuccess(res, await ordersService.getOrder(getAuth(req), id));
};

export const updateStatus: RequestHandler = async (req, res) => {
  const { id } = getValidated<IdParam>(res, "params");
  const input = getValidated<UpdateOrderStatusInput>(res, "body");
  sendSuccess(res, await ordersService.updateOrderStatus(getAuth(req), id, input));
};

export const dispatch: RequestHandler = async (req, res) => {
  const { id } = getValidated<IdParam>(res, "params");
  const input = getValidated<DispatchOrderInput>(res, "body");
  sendSuccess(res, await ordersService.dispatchOrder(getAuth(req), id, input));
};

export const delivery: RequestHandler = async (req, res) => {
  const { id } = getValidated<IdParam>(res, "params");
  const input = getValidated<DeliveryUpdateInput>(res, "body");
  sendSuccess(res, await ordersService.markOrderDelivered(getAuth(req), id, input));
};
