"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ChevronDown, Check, Globe } from "@/components/ui/icons";
import { useDismiss } from "@/hooks/use-dismiss";
import { LOCALE_COOKIE, locales, localeMeta, type Locale } from "@/i18n/config";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";

/** Mémorise la langue choisie (cookie non sensible, relu par le proxy pour les chemins sans préfixe). */
function rememberLocale(next: Locale): void {
  document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
}

/** Sélecteur de langue FR / EN / AR — mémorisé par cookie, l'URL suit la langue. */
export function LocaleSwitcher({
  tone = "ink",
  variant = "compact",
  onSwitched,
}: {
  tone?: "ink" | "light" | "current";
  /** `compact` : pilule dans l'en-tête ; `inline` : rangée de boutons (menu mobile). */
  variant?: "compact" | "inline";
  onSwitched?: () => void;
}) {
  const { locale, dict } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  useDismiss(containerRef, () => setOpen(false), open);

  const switchTo = (next: Locale) => {
    setOpen(false);
    if (next === locale) {
      return;
    }

    rememberLocale(next);

    // Lu au clic uniquement (pas de hook de route : la coquille reste prérendable).
    const rest = window.location.pathname.split("/").slice(2).join("/");
    const target = `/${next}${rest ? `/${rest}` : ""}${window.location.search}`;

    onSwitched?.();
    router.push(target);
  };

  if (variant === "inline") {
    return (
      <div role="group" aria-label={dict.nav.switchLanguage} className="flex items-center gap-2">
        {locales.map((code) => {
          const active = code === locale;
          return (
            <button
              key={code}
              type="button"
              onClick={() => switchTo(code)}
              aria-current={active ? "true" : undefined}
              className={cn(
                "inline-flex h-10 items-center rounded-xs border px-4 font-mono text-[11px] font-medium uppercase tracking-[0.08em] transition-colors duration-300",
                active
                  ? "border-on-night bg-on-night text-ink"
                  : "border-night-line text-on-night-muted hover:border-on-night/60 hover:text-on-night",
              )}
            >
              {localeMeta[code].nativeLabel}
            </button>
          );
        })}
      </div>
    );
  }

  const onDark = tone === "light";
  const inherited = tone === "current";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={dict.nav.switchLanguage}
        className={cn(
          "inline-flex h-10 items-center gap-1.5 rounded-xs px-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.03em] transition-opacity duration-200 sm:px-3",
          inherited
            ? "text-current hover:opacity-70"
            : onDark
              ? "text-on-night hover:bg-white/10"
              : "text-ink hover:bg-paper",
        )}
      >
        <Globe className="size-4" />
        {localeMeta[locale].label}
        <ChevronDown
          aria-hidden="true"
          className={cn("size-3.5 transition-transform duration-300", open && "rotate-180")}
        />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label={dict.nav.language}
          className="absolute end-0 top-full z-50 mt-2 w-44 border border-line bg-canvas p-1 text-ink shadow-[0_30px_60px_-20px_rgba(0,0,0,0.35)]"
        >
          {locales.map((code) => {
            const active = code === locale;
            return (
              <button
                key={code}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => switchTo(code)}
                className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-start text-sm text-ink transition-colors hover:bg-paper"
              >
                <span className="flex items-center gap-2">
                  <span className="label-micro w-6 text-ink-muted">{localeMeta[code].label}</span>
                  {localeMeta[code].nativeLabel}
                </span>
                {active ? <Check className="size-4 text-signal-deep" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
