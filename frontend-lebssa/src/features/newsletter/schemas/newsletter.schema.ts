import { z } from "zod";

export interface NewsletterMessages {
  required: string;
  email: string;
}

/**
 * Champ e-mail de la newsletter : même règle que les formulaires de compte
 * (obligatoire puis adresse valide) — miroir de la validation backend le jour
 * où le module newsletter existera.
 */
export function createNewsletterSchema(messages: NewsletterMessages) {
  return z.object({
    email: z
      .string()
      .trim()
      .min(1, messages.required)
      .pipe(z.email(messages.email)),
  });
}

export type NewsletterValues = z.infer<ReturnType<typeof createNewsletterSchema>>;
