"use client";

import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { useI18n } from "@/i18n/provider";
import { authService } from "../services/auth.service";
import { toFieldErrors } from "../schemas/issues";
import { createForgotPasswordSchema } from "../schemas/auth.schema";

/** Demande de réinitialisation : la réponse reste identique, que le compte existe ou non. */
export function ForgotPasswordForm() {
  const { dict } = useI18n();
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const schema = createForgotPasswordSchema({ errors: dict.auth.errors, required: dict.common.required });
    const parsed = schema.safeParse({ email });
    if (!parsed.success) {
      setErrors(toFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await authService.forgotPassword(parsed.data.email);
      setSent(true);
    } catch {
      setFormError(dict.auth.errors.generic);
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <Alert tone="success" role="status">
        {dict.auth.forgot.sent}
      </Alert>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <Field
        label={dict.auth.fields.email}
        type="email"
        autoComplete="email"
        inputMode="email"
        dir="ltr"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={errors.email}
      />

      {formError ? <Alert tone="error">{formError}</Alert> : null}

      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitting ? <Spinner /> : null}
        {submitting ? dict.auth.forgot.submitting : dict.auth.forgot.submit}
      </Button>
    </form>
  );
}
