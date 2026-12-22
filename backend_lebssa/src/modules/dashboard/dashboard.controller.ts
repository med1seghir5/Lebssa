// Dashboard & Analytics — contrôleur HTTP du module dashboard.
import type { RequestHandler } from "express";
import { sendSuccess } from "../../utils/api-response";
import { getMetrics } from "./dashboard.service";

export const metrics: RequestHandler = async (_req, res) => {
  sendSuccess(res, await getMetrics());
};
