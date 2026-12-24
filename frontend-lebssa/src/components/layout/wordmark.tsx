"use client";

import { LocaleLink } from "@/i18n/link";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";

/**
 * Logotype Lebassti : Mona Sans semi-bold en capitales, sans ornement —
 * posé au centre de l'en-tête comme le logotype Icebug.
 * `tone="current"` hérite de la couleur de l'en-tête (transparent ou clair).
 * Mène au hero de l'accueil ; déjà sur l'accueil, on remonte sans recharger.
 */
export function Wordmark({
  className,
  tone = "ink",
}: {
  className?: string;
  tone?: "ink" | "light" | "current";
}) {
  const { dict, locale } = useI18n();
  const homeHref = localePath(locale, "/");

  return (
    <LocaleLink
      href="/#hero"
      aria-label={dict.nav.home}
      onClick={(event) => {
        if (window.location.pathname !== homeHref) return;
        event.preventDefault();
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        document.getElementById("hero")?.scrollIntoView({
          behavior: reduce ? "auto" : "smooth",
        });
      }}
      className={cn("inline-flex items-center", className)}
    >
      <span
        className={cn(
          "text-[1.2rem] font-semibold uppercase leading-none tracking-[-0.02em]",
          tone === "light" && "text-white",
          tone === "ink" && "text-ink",
          tone === "current" && "text-current",
        )}
      >
        Lebassti
      </span>
    </LocaleLink>
  );
}
