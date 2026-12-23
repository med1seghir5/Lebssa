"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { localePath } from "@/i18n/paths";
import { LoginForm } from "./login-form";

/** Paramètre `next` sûr : chemin interne uniquement (pas de redirection externe ni backslash). */
export function safeNextPath(next: string | null, fallback: string): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\")
    ? next
    : fallback;
}

/** Écran de connexion : après succès, retour à `?next=` ou au profil. */
export function LoginScreen() {
  const { dict, locale } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const target = safeNextPath(searchParams.get("next"), "/account/profile");

  return (
    <div>
      <p className="eyebrow text-ink-muted">{dict.auth.login.eyebrow}</p>
      <h1 className="display display-xl mt-5 text-ink">{dict.auth.login.title}</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">{dict.auth.login.subtitle}</p>
      <div className="mt-10">
        <LoginForm onSuccess={() => router.push(localePath(locale, target))} />
      </div>
    </div>
  );
}
