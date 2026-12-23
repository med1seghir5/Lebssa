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
import { createRegisterSchema } from "../schemas/auth.schema";

export interface RegisterFormProps {
  onSuccess?: () => void;
  /** Intégré (checkout) : pas de lien vers la page de connexion. */
  embedded?: boolean;
}

/** Création de compte — le compte est obligatoire pour confirmer une commande. */
export function RegisterForm({ onSuccess, embedded = false }: RegisterFormProps) {
  const { dict } = useI18n();
  const { register } = useAuth();
  const [values, setValues] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const setField = (field: keyof typeof values) => (event: { target: { value: string } }) =>
    setValues((prev) => ({ ...prev, [field]: event.target.value }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const schema = createRegisterSchema({ errors: dict.auth.errors, required: dict.common.required });
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      setErrors(toFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await register(parsed.data);
      onSuccess?.();
    } catch (error) {
      setFormError(getAuthErrorMessage(error, dict.auth.errors));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <Field
          label={dict.auth.fields.firstName}
          autoComplete="given-name"
          value={values.firstName}
          onChange={setField("firstName")}
          error={errors.firstName}
        />
        <Field
          label={dict.auth.fields.lastName}
          autoComplete="family-name"
          value={values.lastName}
          onChange={setField("lastName")}
          error={errors.lastName}
        />
      </div>
      <Field
        label={dict.auth.fields.email}
        type="email"
        autoComplete="email"
        inputMode="email"
        dir="ltr"
        value={values.email}
        onChange={setField("email")}
        error={errors.email}
      />
      <PasswordField
        label={dict.auth.fields.password}
        autoComplete="new-password"
        value={values.password}
        onChange={setField("password")}
        error={errors.password}
        hint={dict.auth.fields.passwordHint}
      />
      <PasswordField
        label={dict.auth.fields.confirmPassword}
        autoComplete="new-password"
        value={values.confirmPassword}
        onChange={setField("confirmPassword")}
        error={errors.confirmPassword}
      />

      {formError ? <Alert tone="error">{formError}</Alert> : null}

      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitting ? <Spinner /> : null}
        {submitting ? dict.auth.register.submitting : dict.auth.register.submit}
      </Button>

      {!embedded ? (
        <p className="text-center text-xs text-ink-soft">
          {dict.auth.register.hasAccount}{" "}
          <LocaleLink href="/login" className="link-line font-semibold text-ink">
            {dict.auth.register.loginLink}
          </LocaleLink>
        </p>
      ) : null}
    </form>
  );
}
