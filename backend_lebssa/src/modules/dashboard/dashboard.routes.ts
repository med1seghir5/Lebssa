import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate";
import { authorize } from "../../middlewares/authorize";
import * as dashboardController from "./dashboard.controller";

/**
 * Dashboard & Analytics — statistiques de revenus & de stock (lecture seule).
 *
 * Endpoints :
 *   GET /api/dashboard/metrics   (Admin — dashboard:read)
 */
export const dashboardRouter = Router();

dashboardRouter.get(
  "/metrics",
  authenticate,
  authorize({ permissions: ["dashboard:read"] }),
  dashboardController.metrics,
);
