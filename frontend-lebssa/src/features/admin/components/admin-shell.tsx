"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/layout/wordmark";
import { ArrowStart, ChevronEnd } from "@/components/ui/icons";
import { LinkButton } from "@/components/ui/link-button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatePanel } from "@/components/ui/state-panel";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { LocaleLink } from "@/i18n/link";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";

const MODULE_LINKS = [
  { key: "dashboard", href: "/admin" },
  { key: "products", href: "/admin/products" },
  { key: "categories", href: "/admin/categories" },
  { key: "orders", href: "/admin/orders" },
  { key: "stock", href: "/admin/stock" },
  { key: "accounts", href: "/admin/accounts" },
] as const;

/**
 * Coquille d'administration (rôle ADMIN) : barre latérale encre, navigation
 * des modules et garde d'affichage. Le Backend API revérifie rôle et permissions
 * à chaque requête — cette garde n'est qu'un confort de navigation.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const { dict, locale } = useI18n();
  const { user, status, logout } = useAuth();
  const router = useRouter();

  if (status === "loading") {
    return (
      <div className="min-h-svh bg-canvas p-8" role="status" aria-label={dict.common.loading}>
        <Skeleton className="h-6 w-40" />
        <Skeleton className="mt-10 h-12 w-72 max-w-full" />
        <Skeleton className="mt-6 h-4 w-full max-w-md" />
      </div>
    );
  }

  if (status === "anonymous" || !user) {
    const loginHref = `${localePath(locale, "/login")}?next=${encodeURIComponent("/admin")}`;
    return (
      <div className="min-h-svh bg-canvas">
        <div className="shell py-10">
          <Wordmark />
        </div>
        <div className="shell pb-20">
          <StatePanel
            framed={false}
            eyebrow={dict.admin.eyebrow}
            title={dict.account.guard.title}
            body={dict.account.guard.body}
            action={<LinkButton href={loginHref}>{dict.account.guard.cta}</LinkButton>}
          />
        </div>
      </div>
    );
  }

  if (user.role !== "ADMIN") {
    return (
      <div className="min-h-svh bg-canvas">
        <div className="shell py-10">
          <Wordmark />
        </div>
        <div className="shell pb-20">
          <StatePanel
            framed={false}
            eyebrow={dict.admin.eyebrow}
            title={dict.admin.guard.title}
            body={dict.admin.guard.body}
            action={
              <LinkButton href={localePath(locale, "/")} variant="outline">
                {dict.admin.guard.cta}
              </LinkButton>
            }
          />
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    await logout();
    router.push(localePath(locale, "/"));
  };

  return (
    <div className="min-h-svh bg-canvas lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="flex flex-col gap-6 bg-night p-6 text-on-night sm:p-8 lg:sticky lg:top-0 lg:h-svh">
        <div>
          <Wordmark tone="light" />
          <p className="eyebrow mt-2 text-on-night-muted">{dict.admin.eyebrow}</p>
        </div>

        <nav
          aria-label={dict.admin.eyebrow}
          className="no-scrollbar -mx-6 flex gap-2 overflow-x-auto px-6 sm:-mx-8 sm:px-8 lg:mx-0 lg:flex-1 lg:flex-col lg:gap-0 lg:overflow-visible lg:border-t lg:border-night-line lg:px-0 lg:pt-2"
        >
          {MODULE_LINKS.map((item) => (
            <LocaleLink
              key={item.key}
              href={item.href}
              className="inline-flex shrink-0 items-center justify-between gap-3 whitespace-nowrap rounded-xs border border-night-line px-4 py-2 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-on-night-muted transition-colors duration-300 hover:border-on-night hover:text-on-night lg:rounded-none lg:border-x-0 lg:border-t-0 lg:border-b lg:border-night-line lg:px-0 lg:py-4"
            >
              {dict.admin.nav[item.key]}
              <ChevronEnd aria-hidden="true" className="hidden size-3.5 lg:block" />
            </LocaleLink>
          ))}
        </nav>

        <div className="flex items-center justify-between gap-4 border-t border-night-line pt-4 lg:mt-auto lg:flex-col lg:items-stretch lg:gap-4">
          <div className="hidden lg:block">
            <p className="text-xs font-semibold text-on-night">
              {user.firstName} {user.lastName}
            </p>
            <p className="mt-0.5 truncate text-xs text-on-night-muted">
              <bdi>{user.email}</bdi>
            </p>
          </div>
          <div className="flex w-full items-center justify-between gap-4 text-[11px] font-bold uppercase tracking-[0.14em]">
            <LocaleLink
              href="/"
              className="inline-flex items-center gap-2 text-on-night-muted transition-colors hover:text-on-night"
            >
              <ArrowStart className="size-3.5" />
              {dict.common.backToShop}
            </LocaleLink>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="text-on-night-muted transition-colors hover:text-signal"
            >
              {dict.account.nav.logout}
            </button>
          </div>
        </div>
      </aside>

      <main className="min-w-0 px-5 py-10 sm:px-10 lg:px-12 lg:py-14 xl:px-16">{children}</main>
    </div>
  );
}
