import { buttonClassName } from "@/components/ui/button";
import { ArrowEnd } from "@/components/ui/icons";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/fr";
import { LocaleLink } from "@/i18n/link";

/**
 * Bandeau d'appel à l'action façon « Shoe finder » d'Icebug : bloc centré
 * sur gris clair, titre semi-bold, texte gris et bouton encre plein.
 */
export function CtaBand({ copy, locale }: { copy: Dictionary["ctaBand"]; locale: Locale }) {
  void locale;

  return (
    <section aria-labelledby="cta-band-title" className="border-t border-line bg-paper">
      <div className="shell flex flex-col items-center py-24 text-center lg:py-36">
        <p className="eyebrow text-ink-muted">{copy.eyebrow}</p>
        <h2 id="cta-band-title" className="display display-xl mt-5 max-w-3xl text-ink">
          {copy.title}
        </h2>
        <p className="mt-5 max-w-md text-pretty text-sm leading-relaxed text-ink-muted">
          {copy.body}
        </p>
        <LocaleLink
          href="/products"
          className={buttonClassName({ variant: "primary", size: "lg", className: "mt-9" })}
        >
          {copy.cta}
          <ArrowEnd className="size-4 transition-transform duration-200 group-hover/btn:translate-x-1 rtl:group-hover/btn:-translate-x-1" />
        </LocaleLink>
      </div>
    </section>
  );
}
