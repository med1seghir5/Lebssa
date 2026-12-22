// Notification — EmailService : envoi des e-mails transactionnels via
// `integrations/resend` (seul module autorisé à appeler Resend).
// Le rendu est délégué à `notifications.templates.ts` ; les erreurs transitoires
// (limite de débit, 5xx, réseau) sont réessayées, les erreurs permanentes non.
import { createHash } from "node:crypto";
import { RESEND_FROM_EMAIL, resend } from "../../integrations/resend";
import {
  renderOrderConfirmationEmail,
  renderOrderStatusUpdateEmail,
  renderPasswordResetEmail,
} from "./notifications.templates";
import type {
  EmailTemplateName,
  OrderConfirmationEmailInput,
  OrderStatusUpdateEmailInput,
  PasswordResetEmailInput,
  RenderedEmail,
} from "./notifications.types";
import { recipientEmailSchema } from "./notifications.validation";

const MAX_ATTEMPTS = 3;
const RETRY_DELAYS_MS: readonly number[] = [250, 750];

/** Noms d'erreur Resend considérés comme transitoires (nouvel essai utile). */
const TRANSIENT_ERROR_NAMES = new Set([
  "rate_limit_exceeded",
  "application_error",
  "internal_server_error",
]);

/** Échec d'envoi d'un e-mail (message volontairement générique, sans destinataire). */
export class EmailDeliveryError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "EmailDeliveryError";
  }
}

export interface SendEmailOptions {
  to: string;
  template: EmailTemplateName;
  idempotencyKey?: string;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function validateRecipient(to: string): string {
  const parsed = recipientEmailSchema.safeParse(to);
  if (!parsed.success) {
    throw new EmailDeliveryError("Invalid email recipient");
  }
  return parsed.data;
}

function shortHash(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 32);
}

/**
 * Envoie un e-mail déjà rendu. Valide le destinataire, réessaie les erreurs
 * transitoires (3 tentatives au total, délais courts) et transmet la clé
 * d'idempotence à Resend pour éviter les doublons lors d'un nouvel essai.
 */
export async function sendEmail(message: RenderedEmail, options: SendEmailOptions): Promise<void> {
  const to = validateRecipient(options.to);

  let lastErrorName = "UnknownError";

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    let transient = false;

    try {
      const { error } = await resend.emails.send(
        {
          from: RESEND_FROM_EMAIL,
          to,
          subject: message.subject,
          text: message.text,
          html: message.html,
        },
        options.idempotencyKey ? { idempotencyKey: options.idempotencyKey } : undefined,
      );

      if (!error) {
        console.log(`[notifications] Email "${options.template}" sent`);
        return;
      }

      lastErrorName = error.name;
      transient = TRANSIENT_ERROR_NAMES.has(error.name);
    } catch (error) {
      // Exception du SDK (réseau, délai dépassé) : considérée comme transitoire.
      lastErrorName = error instanceof Error ? error.name : "UnknownError";
      transient = true;
    }

    if (!transient) {
      break;
    }

    if (attempt < MAX_ATTEMPTS) {
      await delay(RETRY_DELAYS_MS[attempt - 1] ?? 750);
    }
  }

  console.error(`[notifications] Email "${options.template}" delivery failed (${lastErrorName})`);
  throw new EmailDeliveryError("Email delivery failed");
}

/** E-mail de réinitialisation de mot de passe (lien à usage unique). */
export async function sendPasswordResetEmail(input: PasswordResetEmailInput): Promise<void> {
  await sendEmail(renderPasswordResetEmail(input), {
    to: input.to,
    template: "password-reset",
    idempotencyKey: `password-reset:${shortHash(input.resetUrl)}`,
  });
}

/** E-mail de confirmation de commande (livraison annoncée sous 2 jours). */
export async function sendOrderConfirmationEmail(input: OrderConfirmationEmailInput): Promise<void> {
  await sendEmail(renderOrderConfirmationEmail(input), {
    to: input.to,
    template: "order-confirmation",
    idempotencyKey: `order-confirmation:${input.orderNumber}`,
  });
}

/** E-mail de changement de statut de commande (dispatch, livraison, annulation). */
export async function sendOrderStatusUpdateEmail(input: OrderStatusUpdateEmailInput): Promise<void> {
  await sendEmail(renderOrderStatusUpdateEmail(input), {
    to: input.to,
    template: "order-status-update",
    idempotencyKey: `order-status:${input.orderNumber}:${input.status}`,
  });
}
