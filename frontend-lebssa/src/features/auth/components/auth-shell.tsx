import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowStart } from "@/components/ui/icons";
import { Wordmark } from "@/components/layout/wordmark";
import type { Dictionary } from "@/i18n/dictionaries/fr";
import type { Locale } from "@/i18n/config";
import { localePath } from "@/i18n/paths";

/**
 * Coquille des pages d'authentification : panneau éditorial encre (desktop)
 * et colonne de formulaire centrée. Le formulaire est fourni par la page.
 */
export function AuthShell({
  locale,
  dict,
  children,
}: {
  locale: Locale;
  dict: Dictionary;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-svh bg-canvas lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden overflow-hidden bg-night text-on-night lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -start-24 -top-24 size-[28rem] rounded-full bg-signal/20 blur-[120px]"
        />
        <Wordmark tone="light" className="relative" />

        <div className="relative">
          <p className="eyebrow text-on-night-muted">{dict.brand.tagline}</p>
          <p className="display display-xl mt-5 max-w-md text-balance text-on-night">{dict.auth.side.title}</p>
          <ul className="mt-10 border-t border-night-line">
            {dict.auth.side.points.map((point, index) => (
              <li key={point} className="flex items-baseline gap-5 border-b border-night-line py-4">
                <span className="font-mono text-xs text-white/60">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="text-sm text-on-night-muted">{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <p
          aria-hidden="true"
          className="display pointer-events-none relative select-none overflow-hidden whitespace-nowrap text-[6.25rem] leading-[0.82] tracking-[-0.02em] text-transparent [-webkit-text-stroke:1px_rgba(244,242,236,0.1)] xl:text-[8rem]"
        >
          LEBASSTI
        </p>
      </aside>

      <div className="flex min-h-svh flex-col px-5 py-6 sm:px-10 lg:px-16 xl:px-24">
        <div className="flex items-center justify-between gap-4">
          <Wordmark className="lg:hidden" />
          <Link
            href={localePath(locale, "/")}
            className="ms-auto inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-ink-soft transition-colors hover:text-ink"
          >
            <ArrowStart className="size-3.5" />
            {dict.common.backToShop}
          </Link>
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">{children}</div>
      </div>
    </div>
  );
}
