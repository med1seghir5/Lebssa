"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { ChevronEnd } from "@/components/ui/icons";
import { LinkButton } from "@/components/ui/link-button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatePanel } from "@/components/ui/state-panel";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { LocaleLink } from "@/i18n/link";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";

const NAV_LINK =
  "flex w-full items-center justify-between gap-3 border-b border-line py-4 text-[11px] font-bold uppercase tracking-[0.16em] text-ink transition-colors duration-300 hover:text-signal-deep";

/**
 * Espace compte : garde d'affichage (le Backend API reste la seule autorité),
 * navigation profil / commandes / déconnexion et contenu de la page.
 */
export function AccountShell({ children }: { children: ReactNode }) {
  const { dict, locale } = useI18n();
  const { user, status, logout } = useAuth();
  const router = useRouter();

  if (status === "loading") {
    return (
      <section className="bg-canvas" role="status" aria-label={dict.account.profile.loading}>
        <div className="shell pt-10 pb-24 lg:pt-14 lg:pb-32">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="mt-6 h-12 w-72 max-w-full" />
          <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:gap-16">
            <div className="space-y-4 lg:col-span-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-24" />
            </div>
            <div className="space-y-4 lg:col-span-9">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (status === "anonymous" || !user) {
    const loginHref = `${localePath(locale, "/login")}?next=${encodeURIComponent("/account/profile")}`;
    return (
      <section className="bg-canvas">
        <div className="shell py-20 lg:py-28">
          <StatePanel
            framed={false}
            eyebrow={dict.account.eyebrow}
            title={dict.account.guard.title}
            body={dict.account.guard.body}
            action={<LinkButton href={loginHref}>{dict.account.guard.cta}</LinkButton>}
          />
        </div>
      </section>
    );
  }

  const handleLogout = async () => {
    await logout();
    router.push(localePath(locale, "/"));
  };

  return (
    <section className="bg-canvas">
      <div className="shell pt-10 pb-24 lg:pt-14 lg:pb-32">
        <p className="eyebrow text-ink-muted">{dict.account.eyebrow}</p>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <h1 className="display display-xl text-ink">{dict.account.title}</h1>
          <p className="text-sm text-ink-soft">
            {user.firstName} {user.lastName}
          </p>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:gap-16">
          <aside className="lg:col-span-3">
            <nav
              aria-label={dict.account.title}
              className="border-t border-line lg:sticky lg:top-[calc(var(--header-h,76px)+2rem)]"
            >
              <LocaleLink href="/account/profile" className={NAV_LINK}>
                {dict.account.nav.profile}
                <ChevronEnd aria-hidden="true" className="size-3.5 text-ink-faint" />
              </LocaleLink>
              <LocaleLink href="/account/orders" className={NAV_LINK}>
                {dict.account.nav.orders}
                <ChevronEnd aria-hidden="true" className="size-3.5 text-ink-faint" />
              </LocaleLink>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className={`${NAV_LINK} text-start text-ink-soft hover:text-danger`}
              >
                {dict.account.nav.logout}
              </button>
            </nav>
          </aside>

          <div className="min-w-0 lg:col-span-9">{children}</div>
        </div>
      </div>
    </section>
  );
}
