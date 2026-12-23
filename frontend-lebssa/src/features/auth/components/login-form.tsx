"use client";

import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, PasswordField } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { LocaleLink } from "@/i18n/link";
import { useI18n } from "@/i18n/provider";
import { getAuthErrorMessage } from "../hooks/auth-error";
import { useAuth } from "../hooks/use-auth";
import { toFieldErrors } from "../schemas/issues";
import { createLoginSchema } from "../schemas/auth.schema";

export interface LoginFormProps {
  onSuccess?: () => void;
  /** Intégré (checkout) : pas de liens de navigation vers les autres pages d'auth. */
  embedded?: boolean;
}

/** Formulaire de connexion — validation Zod miroir du backend, erreurs API traduites. */
export function LoginForm({ onSuccess, embedded = false }: LoginFormProps) {
  const { dict } = useI18n();
  const { login } = useAuth();
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const schema = createLoginSchema({ errors: dict.auth.errors, required: dict.common.required });
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      setErrors(toFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await login(parsed.data);
      onSuccess?.();
    } catch (error) {
      setFormError(getAuthErrorMessage(error, dict.auth.errors));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <Field
        label={dict.auth.fields.email}
        type="email"
        autoComplete="email"
        inputMode="email"
        dir="ltr"
        value={values.email}
        onChange={(event) => setValues((prev) => ({ ...prev, email: event.target.value }))}
        error={errors.email}
      />
      <div>
        <PasswordField
          label={dict.auth.fields.password}
          autoComplete="current-password"
          value={values.password}
          onChange={(event) => setValues((prev) => ({ ...prev, password: event.target.value }))}
          error={errors.password}
        />
        {!embedded ? (
          <div className="mt-3 text-end">
            <LocaleLink
              href="/forgot-password"
              className="link-line text-xs text-ink-soft transition-colors hover:text-ink"
            >
              {dict.auth.login.forgot}
            </LocaleLink>
          </div>
        ) : null}
      </div>

      {formError ? <Alert tone="error">{formError}</Alert> : null}

      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitting ? <Spinner /> : null}
        {submitting ? dict.auth.login.submitting : dict.auth.login.submit}
      </Button>

      {!embedded ? (
        <p className="text-center text-xs text-ink-soft">
          {dict.auth.login.noAccount}{" "}
          <LocaleLink href="/register" className="link-line font-semibold text-ink">
            {dict.auth.login.createLink}
          </LocaleLink>
        </p>
      ) : null}
    </form>
  );
}
