import { z } from "zod";
import { ALGERIAN_WILAYAS } from "../wilayas";

interface MessageBundle {
  required: string;
  email: string;
  phone: string;
  tooLong: string;
}

/** Téléphone international simple : chiffres, espaces, + ( ) . - — 7 à 20 caractères. */
const PHONE_PATTERN = /^\+?[0-9][0-9\s().-]{6,19}$/;

/**
 * Formulaire de livraison du checkout — uniquement les renseignements de
 * l'acheteur (nom, prénom, e-mail, téléphone, wilaya en Algérie, adresse).
 * `CheckoutForm` les mappe vers `CheckoutInput` (`src/types/orders.ts`).
 */
export function createCheckoutSchema(messages: MessageBundle) {
  const name = z.string().trim().min(1, messages.required).max(100, messages.tooLong);
  const phone = z
    .string()
    .trim()
    .min(1, messages.required)
    .pipe(z.string().regex(PHONE_PATTERN, messages.phone));
  const email = z.string().trim().min(1, messages.required).pipe(z.email(messages.email));

  return z.object({
    firstName: name,
    lastName: name,
    email,
    phone,
    wilaya: z
      .string()
      .trim()
      .refine((value) => (ALGERIAN_WILAYAS as readonly string[]).includes(value), messages.required),
    address: z.string().trim().min(1, messages.required).max(200, messages.tooLong),
  });
}

export type CheckoutValues = z.infer<ReturnType<typeof createCheckoutSchema>>;

export const PAYMENT_METHODS = ["card", "cash"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface PaymentValues {
  method: PaymentMethod;
  cardholder: string;
  cardNumber: string;
  expiry: string;
  cvv: string;
}

interface PaymentMessageBundle {
  required: string;
  tooLong: string;
  cardNumber: string;
  expiry: string;
  cvv: string;
}

function luhnValid(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i += 1) {
    let n = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) {
        n -= 9;
      }
    }
    sum += n;
  }
  return sum % 10 === 0;
}

/**
 * Mode de paiement + carte bancaire. Saisie purement locale : les champs carte
 * ne sont pas envoyés à l'API (aucun module paiement côté backend pour l'instant).
 */
export function createPaymentSchema(messages: PaymentMessageBundle) {
  return z
    .object({
      method: z.enum(PAYMENT_METHODS),
      cardholder: z.string().trim(),
      cardNumber: z.string().trim(),
      expiry: z.string().trim(),
      cvv: z.string().trim(),
    })
    .superRefine((value, ctx) => {
      if (value.method !== "card") {
        return;
      }
      if (!value.cardholder) {
        ctx.addIssue({ code: "custom", path: ["cardholder"], message: messages.required });
      } else if (value.cardholder.length > 100) {
        ctx.addIssue({ code: "custom", path: ["cardholder"], message: messages.tooLong });
      }
      const digits = value.cardNumber.replace(/[\s-]/g, "");
      if (!/^\d{13,19}$/.test(digits) || !luhnValid(digits)) {
        ctx.addIssue({ code: "custom", path: ["cardNumber"], message: messages.cardNumber });
      }
      const expiryMatch = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(value.expiry);
      const now = new Date();
      const expired =
        !expiryMatch ||
        (() => {
          const month = Number(expiryMatch[1]);
          const year = 2000 + Number(expiryMatch[2]);
          return year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1);
        })();
      if (expired) {
        ctx.addIssue({ code: "custom", path: ["expiry"], message: messages.expiry });
      }
      if (!/^\d{3,4}$/.test(value.cvv)) {
        ctx.addIssue({ code: "custom", path: ["cvv"], message: messages.cvv });
      }
    });
}
