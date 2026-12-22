// Réponse 429 uniforme pour tous les limiteurs (général `/api` et limiteurs auth).
import type { Options } from "express-rate-limit";
import { sendError } from "../utils/api-response";

export const rateLimitHandler: Options["handler"] = (_req, res) => {
  sendError(res, 429, "RATE_LIMITED", "Too many requests, please try again later");
};
