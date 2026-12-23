"use client";

import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/field";
import { LinkButton } from "@/components/ui/link-button";
import { Spinner } from "@/components/ui/spinner";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";
import { ApiError } from "@/lib/api-client";
import { authService } from "../services/auth.service";
import { toFieldErrors } from "../schemas/issues";
import { createResetPasswordSchema } from "../schemas/auth.schema";

/** Nouveau mot de passe à partir du jeton reçu par e-mail (`?token=`). */
export function ResetPasswordForm({ token }: { token: string | null }) {
  const { dict, locale } = useI18n();
  const [values, setValues] = useState({ password: "", confirmPassword: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  if (!token) {
    return (
      <div className="space-y-6">
        <Alert tone="error">{dict.auth.reset.invalidToken}</Alert>
        <LinkButton href={localePath(locale, "/forgot-password")} variant="outline" className="w-full">
          {dict.auth.forgot.submit}
        </LinkButton>
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-6">
        <Alert tone="success" role="status">
          {dict.auth.reset.success}
        </Alert>
        <LinkButton href={localePath(locale, "/login")} className="w-full">
          {dict.auth.forgot.backToLogin}
        </LinkButton>
      </div>
    );
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const schema = createResetPasswordSchema({ errors: dict.auth.errors, required: dict.common.required });
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      setErrors(toFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await authService.resetPassword({ token, password: parsed.data.password, confirmPassword: parsed.data.confirmPassword });
      setDone(true);
    } catch (error) {
      if (ApiError.isApiError(error) && error.status === 400) {
        setFormError(dict.auth.reset.invalidToken);
      } else {
        setFormError(dict.auth.errors.generic);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <PasswordField
        label={dict.auth.fields.password}
        autoComplete="new-password"
        value={values.password}
        onChange={(event) => setValues((prev) => ({ ...prev, password: event.target.value }))}
        error={errors.password}
        hint={dict.auth.fields.passwordHint}
      />
      <PasswordField
        label={dict.auth.fields.confirmPassword}
        autoComplete="new-password"
        value={values.confirmPassword}
        onChange={(event) => setValues((prev) => ({ ...prev, confirmPassword: event.target.value }))}
        error={errors.confirmPassword}
      />

      {formError ? <Alert tone="error">{formError}</Alert> : null}

      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitting ? <Spinner /> : null}
        {submitting ? dict.auth.reset.submitting : dict.auth.reset.submit}
      </Button>
    </form>
  );
}
