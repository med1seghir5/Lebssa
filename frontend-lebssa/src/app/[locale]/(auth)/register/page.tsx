import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFormFallback } from "@/features/auth/components/auth-form-fallback";
import { RegisterScreen } from "@/features/auth/components/register-screen";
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
  return { title: getDictionary(locale).auth.register.eyebrow };
}

export default function RegisterPage() {
  return (
    <PageTransition><Suspense fallback={<AuthFormFallback />}>
      <RegisterScreen />
    </Suspense></PageTransition>
  );
}
