import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate";
import { authorize } from "../../middlewares/authorize";
import { validate } from "../../middlewares/validate";
import { idParamSchema } from "../../utils/validation";
import * as ordersController from "./orders.controller";
import {
  deliveryUpdateSchema,
  dispatchOrderSchema,
  updateOrderStatusSchema,
} from "./orders.validation";

/**
 * Order Management — commandes, statuts, historique & suivi, dispatch livreur.
 * Seul module à écrire les commandes et leurs statuts.
 *
 * Endpoints :
 *   GET   /api/orders                  (User : ses commandes — Delivery Driver : les commandes assignées — Admin : toutes)
 *   GET   /api/orders/:id              (User propriétaire, Delivery Driver assigné ou Admin)
 *   PATCH /api/orders/:id/status       (Admin — orders:manage)
 *   PATCH /api/orders/:id/dispatch     (Admin — orders:manage : dispatch au Delivery Driver)
 *   PATCH /api/orders/:id/delivery     (Delivery Driver — orders:deliver : statut après livraison)
 */
export const ordersRouter = Router();

ordersRouter.get("/", authenticate, ordersController.list);

ordersRouter.get(
  "/:id",
  authenticate,
  validate({ params: idParamSchema }),
  ordersController.get,
);

ordersRouter.patch(
  "/:id/status",
  authenticate,
  authorize({ permissions: ["orders:manage"] }),
  validate({ params: idParamSchema, body: updateOrderStatusSchema }),
  ordersController.updateStatus,
);

ordersRouter.patch(
  "/:id/dispatch",
  authenticate,
  authorize({ permissions: ["orders:manage"] }),
  validate({ params: idParamSchema, body: dispatchOrderSchema }),
  ordersController.dispatch,
);

ordersRouter.patch(
  "/:id/delivery",
  authenticate,
  authorize({ permissions: ["orders:deliver"] }),
  validate({ params: idParamSchema, body: deliveryUpdateSchema }),
  ordersController.delivery,
);
