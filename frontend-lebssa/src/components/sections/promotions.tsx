"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { buttonClassName } from "@/components/ui/button";
import { TickerBand } from "@/components/shared/ticker-band";
import type { Dictionary } from "@/i18n/dictionaries/fr";
import { LocaleLink } from "@/i18n/link";

const EASE = [0.16, 1, 0.3, 1] as const;

const container = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.09, delayChildren: 0.05 } },
};

const fade = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: EASE } },
};

const line = {
  hidden: { y: "112%" },
  visible: { y: "0%", transition: { duration: 1, ease: EASE } },
};

const card = {
  hidden: { opacity: 0, y: 56, scale: 0.96 },
  visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.9, ease: EASE } },
};

/** Visuels des trois coloris du sweat, servis par Cloudinary (`lebssa/products/coloris/...`). */
const CARDS = [
  "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products/coloris/01-sweat-noir-sans-mannequin.png",
  "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products/coloris/01-sweat-rouge-sans-mannequin.png",
  "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products/coloris/01-sweat-bleu-sans-mannequin.png",
];

/** Paramètre `?color=` de la fiche promo (`/promotions/sweat`). */
const COLOR_KEYS = ["noir", "rouge", "bleu"] as const;

/** Met en avant le mot d'accent (mono + couleur signal), comme dans le hero. */
function Highlight({ text, accent }: { text: string; accent: string }) {
  const index = accent ? text.toLowerCase().indexOf(accent.toLowerCase()) : -1;
  if (index === -1) {
    return <>{text}</>;
  }
  return (
    <>
      {text.slice(0, index)}
      <em className="font-normal not-italic text-signal">
        {text.slice(index, index + accent.length)}
      </em>
      {text.slice(index + accent.length)}
    </>
  );
}

/**
 * Remises : bandeau défilant, titre en lignes masquées, trois coloris du
 * sweat à −50 % révélés au défilement et les engagements de service en trois
 * offres.
 */
export function PromotionsSection({ copy }: { copy: Dictionary["promotions"] }) {
  const reduce = useReducedMotion();
  const hidden = reduce ? false : "hidden";

  return (
    <section id="promotions" aria-labelledby="promotions-title" className="bg-canvas">
      <TickerBand items={copy.ribbon} />

      <div className="shell pb-20 pt-16 lg:pb-28 lg:pt-24">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Texte */}
          <motion.div
            variants={container}
            initial={hidden}
            whileInView="visible"
            viewport={{ once: true, amount: 0.25 }}
            className="flex flex-col justify-center lg:col-span-5"
          >
            <h2 id="promotions-title" className="display display-xl mt-4 max-w-[14ch] text-ink">
              {copy.titleLines.map((text) => (
                <span key={text} className="-mb-[0.08em] block overflow-hidden pb-[0.08em]">
                  <motion.span variants={line} className="block">
                    <Highlight text={text} accent={copy.accentWord} />
                  </motion.span>
                </span>
              ))}
            </h2>

            <motion.p
              variants={fade}
              className="mt-6 max-w-md text-pretty text-[15px] leading-relaxed text-ink-muted"
            >
              {copy.body}
            </motion.p>

            <motion.div variants={fade} className="mt-8">
              <LocaleLink href="/products" className={buttonClassName({ variant: "primary", size: "lg", className: "btn-shine" })}>
                {copy.cta}
              </LocaleLink>
            </motion.div>
          </motion.div>

          {/* Coloris */}
          <div className="relative lg:col-span-7">
            <motion.ul
              variants={container}
              initial={hidden}
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
              className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:gap-6"
            >
              {CARDS.map((src, index) => {
                const item = copy.cards[index];
                if (!item) {
                  return null;
                }
                return (
                  <motion.li
                    key={src}
                    variants={card}
                    className={index === 1 ? "mt-10 lg:mt-16" : index === 2 ? "mt-4 sm:mt-8" : undefined}
                  >
                    <div className="group">
                      <LocaleLink
                        href={`/promotions/sweat?color=${COLOR_KEYS[index] ?? "noir"}`}
                        aria-label={item.alt}
                        className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
                      >
                        <div className="relative aspect-[4/5] overflow-hidden bg-paper-deep">
                          <Image
                            src={src}
                            alt={item.alt}
                            fill
                            sizes="(min-width: 1024px) 22vw, 45vw"
                            className="object-cover transition-transform duration-700 ease-[var(--ease-out-quart)] group-hover:scale-[1.06]"
                          />
                          <motion.span
                            animate={reduce ? undefined : { scale: [1, 1.06, 1] }}
                            transition={
                              reduce
                                ? undefined
                                : { repeat: Infinity, duration: 2.4, ease: "easeInOut", delay: index * 0.3 }
                            }
                            className="display absolute end-3 top-3 bg-signal px-2 py-1 text-sm text-white"
                          >
                            {copy.tag}
                          </motion.span>
                        </div>
                        <p className="label-micro mt-3 text-ink-muted">{item.label}</p>
                      </LocaleLink>
                    </div>
                  </motion.li>
                );
              })}
            </motion.ul>

            {/* Pastille tournante */}
            <motion.div
              aria-hidden="true"
              animate={reduce ? undefined : { rotate: 360 }}
              transition={reduce ? undefined : { repeat: Infinity, duration: 12, ease: "linear" }}
              className="absolute -top-[4.25rem] end-0 hidden size-24 lg:-top-[5.25rem] flex-col items-center justify-center rounded-full border border-signal bg-canvas text-center shadow-[0_10px_30px_rgba(38,38,38,0.12)] sm:flex lg:size-28"
            >
              <span className="display display-md text-signal">{copy.badge.big}</span>
              <span className="label-micro mt-1 text-ink-muted">{copy.badge.small}</span>
            </motion.div>
          </div>
        </div>

      </div>
    </section>
  );
}
