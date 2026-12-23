"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { formatDate } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";

/** Profil : informations réelles du compte connecté (aucune donnée modifiable ici). */
export function ProfileView() {
  const { dict, locale } = useI18n();
  const { user, status } = useAuth();

  if (status === "loading" || !user) {
    return (
      <div role="status" aria-label={dict.account.profile.loading}>
        <Skeleton className="h-8 w-56" />
        <div className="mt-6 space-y-5 border-t border-line pt-6">
          {[0, 1, 2, 3].map((key) => (
            <div key={key} className="space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-4 w-48" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const rows: Array<{ label: string; value: string; ltr?: boolean }> = [
    { label: dict.account.profile.name, value: `${user.firstName} ${user.lastName}` },
    { label: dict.account.profile.email, value: user.email, ltr: true },
    { label: dict.account.profile.role, value: dict.account.profile.roles[user.role] ?? user.role },
    { label: dict.account.profile.memberSince, value: formatDate(user.createdAt, locale) },
  ];

  return (
    <div>
      <h2 className="display display-md text-ink">{dict.account.profile.title}</h2>
      <dl className="mt-6 border-t border-line">
        {rows.map((row) => (
          <div key={row.label} className="grid gap-1 border-b border-line py-5 sm:grid-cols-3 sm:gap-6">
            <dt className="eyebrow text-ink-muted">{row.label}</dt>
            <dd className="text-[15px] text-ink sm:col-span-2">
              {row.ltr ? <bdi>{row.value}</bdi> : row.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
