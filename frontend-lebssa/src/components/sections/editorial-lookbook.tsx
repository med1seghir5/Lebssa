import { buttonClassName } from "@/components/ui/button";
import { Reveal } from "@/components/shared/reveal";
import { ArrowEnd } from "@/components/ui/icons";
import type { Dictionary } from "@/i18n/dictionaries/fr";
import { LocaleLink } from "@/i18n/link";
import { LookbookGrid } from "./lookbook-grid";

/**
 * Planches du lookbook. Visuels servis par Cloudinary (`lebssa/products/coloris/...`).
 * Les paires image/texte suivent l'ordre de `alts` et `captions` du dictionnaire.
 */
const PLATES = [
  "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products/coloris/02-sweat-rouge-avec-mannequin.png",
  "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products/coloris/03-veste-jean-bleu-sans-mannequin.png",
  "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products/coloris/06-tshirt-noir-avec-mannequin.png",
  "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products/coloris/07-baskets-rouge-packshot-semelle-blanche.png",
];

/**
 * Éditorial / Lookbook : quatre planches verticales 4:5 alignées sur fond
 * papier, chacune légendée en mono ; le CTA mène au catalogue.
 */
export function EditorialLookbook({ copy }: { copy: Dictionary["lookbook"] }) {
  return (
    <section id="lookbook" aria-labelledby="lookbook-title" className="border-t border-line bg-paper">
      <div className="shell py-20 lg:py-28">
        <Reveal className="relative z-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
          <div>
            <h2 id="lookbook-title" className="display display-xl mt-3 max-w-[18ch] text-ink">
              {copy.title}
            </h2>
          </div>
          <div className="flex max-w-md flex-col items-start gap-5">
            <LocaleLink href="/products" className={buttonClassName({ variant: "outline" })}>
              {copy.cta}
              <ArrowEnd className="size-4 transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover/btn:translate-x-[3px] rtl:group-hover/btn:-translate-x-[3px]" />
            </LocaleLink>
          </div>
        </Reveal>

        <LookbookGrid plates={PLATES} alts={copy.alts} captions={copy.captions} />
      </div>
    </section>
  );
}
