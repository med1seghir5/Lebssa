// Cart & Checkout — contrôleurs HTTP du module cart (req → service → utils/api-response).
import type { Request, RequestHandler, Response } from "express";
import { getAuth } from "../../middlewares/authenticate";
import { getValidated } from "../../middlewares/validate";
import { sendSuccess } from "../../utils/api-response";
import {
  clearGuestCartCookie,
  extractGuestCartToken,
  setGuestCartCookie,
} from "./cart.cookies";
import * as cartService from "./cart.service";
import type { CartOwner, CartResult } from "./cart.types";
import type {
  AddCartItemInput,
  CartItemParam,
  CheckoutInput,
  UpdateCartItemInput,
} from "./cart.validation";

function ownerFromRequest(req: Request): CartOwner {
  return {
    userId: req.auth?.userId ?? null,
    guestToken: extractGuestCartToken(req),
  };
}

function sendCartResult(res: Response, result: CartResult): void {
  if (result.guestToken) {
    setGuestCartCookie(res, result.guestToken);
  }
  if (result.clearGuestCookie) {
    clearGuestCartCookie(res);
  }
  sendSuccess(res, result.cart);
}

export const get: RequestHandler = async (req, res) => {
  sendCartResult(res, await cartService.getCart(ownerFromRequest(req)));
};

export const addItem: RequestHandler = async (req, res) => {
  const input = getValidated<AddCartItemInput>(res, "body");
  sendCartResult(res, await cartService.addItem(ownerFromRequest(req), input));
};

export const updateItem: RequestHandler = async (req, res) => {
  const { itemId } = getValidated<CartItemParam>(res, "params");
  const input = getValidated<UpdateCartItemInput>(res, "body");
  sendCartResult(res, await cartService.updateItem(ownerFromRequest(req), itemId, input));
};

export const removeItem: RequestHandler = async (req, res) => {
  const { itemId } = getValidated<CartItemParam>(res, "params");
  sendCartResult(res, await cartService.removeItem(ownerFromRequest(req), itemId));
};

export const checkout: RequestHandler = async (req, res) => {
  const auth = getAuth(req);
  const input = getValidated<CheckoutInput>(res, "body");
  const guestToken = extractGuestCartToken(req);

  const order = await cartService.checkout({ userId: auth.userId, guestToken }, input);
  if (guestToken) {
    clearGuestCartCookie(res);
  }
  sendSuccess(res, order, 201);
};
