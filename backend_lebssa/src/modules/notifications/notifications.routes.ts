import { Router } from "express";

/**
 * Notification — e-mail de confirmation automatique (livraison sous 2 jours).
 * Module interne : déclenché par `cart` à la confirmation de commande ; seul
 * autorisé à appeler Resend (via `integrations/resend`).
 * Aucun endpoint public n'est prévu — le routeur reste vide.
 */
export const notificationsRouter = Router();
