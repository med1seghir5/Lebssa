import Image from "next/image";
import { buttonClassName } from "@/components/ui/button";
import { Reveal } from "@/components/shared/reveal";
import { ArrowEnd } from "@/components/ui/icons";
import type { Dictionary } from "@/i18n/dictionaries/fr";
import { LocaleLink } from "@/i18n/link";

/**
 * Bandeau promotionnel : aplat encre grainé, texte à gauche, visuel du sweat
 * bleu à droite (Cloudinary `lebssa/products/coloris/...`). La promesse est celle du service, réelle et vérifiable
 * — livraison sous 2 jours, e-mail de confirmation, suivi dans le compte :
 * aucun prix barré, aucune remise ni code inventés.
 */
export function PromotionalBanner({ copy }: { copy: Dictionary["promo"] }) {
  return (
    <section
      id="promo"
      aria-labelledby="promo-title"
      className="grain relative border-t border-line bg-night text-on-night"
    >
      <div className="shell grid items-center gap-10 py-16 lg:grid-cols-12 lg:gap-16 lg:py-24">
        <Reveal className="relative z-10 lg:col-span-6">
          <h2 id="promo-title" className="display display-xl mt-4 max-w-[15ch] text-on-night">
            {copy.title}
          </h2>
          <p className="mt-5 max-w-md text-pretty text-[15px] leading-relaxed text-on-night-muted">
            {copy.body}
          </p>
          <div className="mt-8">
            <LocaleLink
              href="/products"
              className={buttonClassName({ variant: "inverse", size: "lg", className: "btn-shine" })}
            >
              {copy.cta}
              <ArrowEnd className="size-4 transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover/btn:translate-x-[3px] rtl:group-hover/btn:-translate-x-[3px]" />
            </LocaleLink>
          </div>
          <p className="mt-8 font-mono text-[11px] uppercase leading-relaxed tracking-[0.06em] text-on-night-faint">
            {copy.note}
          </p>
        </Reveal>

        <Reveal className="relative z-10 lg:col-span-5 lg:col-start-8" delay={0.12}>
          <div className="relative aspect-[4/5] overflow-hidden bg-night-soft">
            <Image
              src="https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products/coloris/01-sweat-bleu-sans-mannequin.png"
              alt={copy.imageAlt}
              fill
              sizes="(min-width: 1024px) 38vw, 100vw"
              className="object-cover"
            />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
