"use client";

import { Wordmark } from "@/components/layout/wordmark";
import { LinkButton } from "@/components/ui/link-button";
import { StatePanel } from "@/components/ui/state-panel";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";

/** 404 localisé : rendu dans la langue active (contexte hérité du layout racine). */
export default function LocaleNotFound() {
  const { dict, locale } = useI18n();

  return (
    <div className="flex min-h-svh flex-col bg-canvas">
      <header className="shell flex h-[68px] items-center lg:h-[76px]">
        <Wordmark />
      </header>
      <main className="shell flex flex-1 items-center justify-center py-20">
        <StatePanel
          framed={false}
          eyebrow={dict.notFound.eyebrow}
          title={dict.notFound.title}
          body={dict.notFound.body}
          action={<LinkButton href={localePath(locale, "/")}>{dict.notFound.cta}</LinkButton>}
        />
      </main>
    </div>
  );
}
