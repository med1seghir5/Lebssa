// Notification — types du module notifications (entrées des e-mails transactionnels).

/** E-mail rendu, prêt à être envoyé (sujet + version texte + version HTML). */
export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

export type EmailTemplateName =
  | "password-reset"
  | "order-confirmation"
  | "order-status-update";

/** Données nécessaires à l'e-mail de réinitialisation de mot de passe. */
export interface PasswordResetEmailInput {
  to: string;
  firstName: string;
  resetUrl: string;
  expiresInMinutes: number;
}

/** Ligne de commande telle qu'affichée dans l'e-mail (montants déjà formatés). */
export interface OrderConfirmationEmailItem {
  productName: string;
  variantSize: string;
  variantColor: string;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
}

export interface OrderConfirmationEmailInput {
  to: string;
  firstName: string;
  orderNumber: string;
  items: OrderConfirmationEmailItem[];
  subtotal: string;
  total: string;
  currency: string;
  shippingAddress: {
    recipientName: string;
    line1: string;
    line2?: string;
    city: string;
    postalCode?: string;
    country: string;
  };
  ordersUrl: string;
}

/** Statuts de commande (miroir de l'enum Prisma `OrderStatus`). */
export type OrderStatusValue = "CONFIRMED" | "DISPATCHED" | "DELIVERED" | "CANCELLED";

export interface OrderStatusUpdateEmailInput {
  to: string;
  firstName: string;
  orderNumber: string;
  status: OrderStatusValue;
  message?: string;
  ordersUrl: string;
}
