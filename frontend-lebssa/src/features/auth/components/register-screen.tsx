"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";
import { RegisterForm } from "./register-form";
import { safeNextPath } from "./login-screen";

/** Écran de création de compte : après succès, session ouverte et retour au parcours. */
export function RegisterScreen() {
  const { dict, locale } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const target = safeNextPath(searchParams.get("next"), "/account/profile");

  return (
    <div>
      <p className="eyebrow text-ink-muted">{dict.auth.register.eyebrow}</p>
      <h1 className="display display-xl mt-5 text-ink">{dict.auth.register.title}</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">{dict.auth.register.subtitle}</p>
      <div className="mt-10">
        <RegisterForm onSuccess={() => router.push(localePath(locale, target))} />
      </div>
    </div>
  );
}
