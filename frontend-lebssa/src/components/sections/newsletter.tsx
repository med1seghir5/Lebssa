"use client";

import { useState, type FormEvent } from "react";
import { Reveal } from "@/components/shared/reveal";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { toFieldErrors } from "@/features/auth/schemas/issues";
import { createNewsletterSchema } from "@/features/newsletter/schemas/newsletter.schema";
import { useI18n } from "@/i18n/provider";

/**
 * Newsletter : colonne éditoriale à gauche, champ souligné + bouton à droite.
 * La saisie est validée par le schéma Zod du domaine. Il n'existe pas encore de
 * module newsletter côté Backend API : après validation, on affiche l'état
 * « service pas encore ouvert » — jamais une fausse confirmation d'inscription.
 * Brancher ici `features/newsletter/services` → `POST /api/newsletter` le jour où.
 */
export function NewsletterSection() {
  const { dict } = useI18n();
  const copy = dict.newsletter;
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [pending, setPending] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const schema = createNewsletterSchema({
      required: dict.common.required,
      email: copy.errors.email,
    });
    const result = schema.safeParse({ email });
    if (!result.success) {
      const fields = toFieldErrors(result.error);
      setError(fields.email ?? copy.errors.email);
      setPending(false);
      return;
    }
    setError(undefined);
    setPending(true);
  }

  return (
    <section
      id="newsletter"
      aria-labelledby="newsletter-title"
      className="border-t border-line bg-canvas"
    >
      <div className="shell py-20 lg:py-28">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end lg:gap-16">
          <Reveal className="lg:col-span-6">
            <h2 id="newsletter-title" className="display display-lg mt-3 max-w-[18ch] text-ink">
              {copy.title}
            </h2>
            <p className="mt-4 max-w-md text-pretty text-sm leading-relaxed text-ink-muted">
              {copy.body}
            </p>
          </Reveal>

          <Reveal className="lg:col-span-5 lg:col-start-8" delay={0.1}>
            <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-6">
              <Field
                label={copy.emailLabel}
                type="email"
                name="email"
                autoComplete="email"
                inputMode="email"
                placeholder={copy.placeholder}
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (error) setError(undefined);
                  if (pending) setPending(false);
                }}
                error={error}
              />
              <Button type="submit" variant="primary" size="lg" className="self-start">
                {copy.submit}
              </Button>
            </form>
            {pending ? (
              <Alert tone="info" className="mt-6" role="status">
                {copy.pending}
              </Alert>
            ) : null}
          </Reveal>
        </div>
      </div>
    </section>
  );
}
