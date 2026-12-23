"use client";

import { useSearchParams } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { ResetPasswordForm } from "./reset-password-form";

/** Écran de réinitialisation : le jeton est lu dans l'URL (`?token=`). */
export function ResetPasswordScreen() {
  const { dict } = useI18n();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  return (
    <div>
      <p className="eyebrow text-ink-muted">{dict.auth.reset.eyebrow}</p>
      <h1 className="display display-xl mt-5 text-ink">{dict.auth.reset.title}</h1>
      <div className="mt-10">
        <ResetPasswordForm token={token} />
      </div>
    </div>
  );
}
