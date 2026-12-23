import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";
import { LocaleLink } from "@/i18n/link";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { PageTransition } from "@/components/shared/page-transition";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    return {};
  }
  return { title: getDictionary(locale).auth.forgot.eyebrow };
}

export default async function ForgotPasswordPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const dict = getDictionary(locale);

  return (
    <PageTransition><div>
      <p className="eyebrow text-ink-muted">{dict.auth.forgot.eyebrow}</p>
      <h1 className="display display-xl mt-5 text-ink">{dict.auth.forgot.title}</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">{dict.auth.forgot.subtitle}</p>
      <div className="mt-10">
        <ForgotPasswordForm />
      </div>
      <p className="mt-8 text-center text-xs text-ink-soft">
        <LocaleLink href="/login" className="link-line font-semibold text-ink">
          {dict.auth.forgot.backToLogin}
        </LocaleLink>
      </p>
    </div></PageTransition>
  );
}
