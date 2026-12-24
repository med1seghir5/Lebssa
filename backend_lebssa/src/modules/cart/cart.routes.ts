import { Router } from "express";
import { authenticate, optionalAuthenticate } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import * as cartController from "./cart.controller";
import {
  addCartItemSchema,
  cartItemParamSchema,
  checkoutSchema,
  updateCartItemSchema,
} from "./cart.validation";

/**
 * Cart & Checkout — panier, quantités & confirmation de commande.
 * Le panier est identifié par le compte connecté (`authenticate` facultatif) ou
 * par le cookie httpOnly `lebassti_cart` pour un invité ; à la connexion, le
 * panier invité est fusionné dans le panier du compte.
 * Le checkout (authenticate obligatoire : compte créé ou connecté au checkout) orchestre :
 *   orders (enregistrer la commande) → inventory (décrémenter le stock)
 *   → notifications (e-mail de confirmation).
 *
 * Endpoints :
 *   GET    /api/cart
 *   POST   /api/cart/items
 *   PATCH  /api/cart/items/:itemId
 *   DELETE /api/cart/items/:itemId
 *   POST   /api/cart/checkout   (authenticate ; coordonnées + adresse de livraison)
 */
export const cartRouter = Router();

cartRouter.get("/", optionalAuthenticate, cartController.get);

cartRouter.post(
  "/items",
  optionalAuthenticate,
  validate({ body: addCartItemSchema }),
  cartController.addItem,
);

cartRouter.patch(
  "/items/:itemId",
  optionalAuthenticate,
  validate({ params: cartItemParamSchema, body: updateCartItemSchema }),
  cartController.updateItem,
);

cartRouter.delete(
  "/items/:itemId",
  optionalAuthenticate,
  validate({ params: cartItemParamSchema }),
  cartController.removeItem,
);

cartRouter.post(
  "/checkout",
  authenticate,
  validate({ body: checkoutSchema }),
  cartController.checkout,
);
