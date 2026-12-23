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
