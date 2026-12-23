import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import compression from "compression";
import { rateLimit } from "express-rate-limit";
import { env } from "./config/env";
import { getAllowedOrigins } from "./config/origins";
import { csrfProtection } from "./middlewares/csrf";
import { rateLimitHandler } from "./middlewares/rate-limit-handler";
import { createRateLimitStore } from "./middlewares/rate-limit-store";
import { errorHandler, notFoundHandler } from "./middlewares/error-handler";
import { authRouter } from "./modules/auth/auth.routes";
import { usersRouter } from "./modules/users/users.routes";
import { productsRouter } from "./modules/products/products.routes";
import { categoriesRouter } from "./modules/categories/categories.routes";
import { cartRouter } from "./modules/cart/cart.routes";
import { ordersRouter } from "./modules/orders/orders.routes";
import { inventoryRouter } from "./modules/inventory/inventory.routes";
import { notificationsRouter } from "./modules/notifications/notifications.routes";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes";

/**
 * Construction de l'app Express : middlewares globaux de sécurité, sonde `/health`,
 * montage des modules métier sous `/api/<module>`, 404 et gestion des erreurs.
 */
export function createApp(): express.Express {
  const app = express();
  const allowedOrigins = getAllowedOrigins();
  const primaryOrigin = allowedOrigins[0] ?? new URL(env.CORS_ORIGIN).origin;

  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use(helmet());
  app.use(
    cors({
      // Origine principale par défaut (les clients sans en-tête Origin gardent
      // le même en-tête de réponse qu'avant) ; origines supplémentaires reflétées.
      origin: (requestOrigin, callback) => {
        callback(
          null,
          requestOrigin && allowedOrigins.includes(requestOrigin) ? requestOrigin : primaryOrigin,
        );
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "10kb" }));
  app.use(express.urlencoded({ extended: true, limit: "10kb" }));
  app.use(cookieParser());
  app.use(compression());
  app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));

  const apiRateLimitStore = createRateLimitStore({ prefix: "api:global", failClosed: false });

  app.use(
    "/api",
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 300,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      handler: rateLimitHandler,
      ...(apiRateLimitStore ? { store: apiRateLimitStore } : {}),
    }),
  );

  // Protection CSRF des routes cookie : méthodes non sûres soumises à l'origine autorisée.
  app.use("/api", csrfProtection);

  // Sonde de disponibilité.
  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  // Modules métier — un module par domaine C4, monté sous /api/<module>.
  // `notifications` est déclenché en interne par `cart` : routeur monté, sans endpoint public.
  app.use("/api/auth", authRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/products", productsRouter);
  app.use("/api/categories", categoriesRouter);
  app.use("/api/cart", cartRouter);
  app.use("/api/orders", ordersRouter);
  app.use("/api/inventory", inventoryRouter);
  app.use("/api/notifications", notificationsRouter);
  app.use("/api/dashboard", dashboardRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
