"use client";

import { motion } from "motion/react";
import { buttonClassName } from "@/components/ui/button";
import type { Dictionary } from "@/i18n/dictionaries/fr";
import { LocaleLink } from "@/i18n/link";
import { HeroVisual } from "./hero-visual";

const EASE = [0.16, 1, 0.3, 1] as const;

const container = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.09, delayChildren: 0.12 } },
};

const fade = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.9, ease: EASE } },
};

const line = {
  hidden: { y: "112%" },
  visible: { y: "0%", transition: { duration: 1.1, ease: EASE } },
};

/** Met en avant le mot d'accent de la ligne (mono + couleur signal). */
function HeroLine({ text, accent }: { text: string; accent: string }) {
  const index = accent ? text.toLowerCase().indexOf(accent.toLowerCase()) : -1;
  if (index === -1) {
    return <>{text}</>;
  }
  return (
    <>
      {text.slice(0, index)}
      <em className="font-mono font-normal not-italic text-signal">
        {text.slice(index, index + accent.length)}
      </em>
      {text.slice(index + accent.length)}
    </>
  );
}

/**
 * Premier écran (version précédente) : typographie éditoriale à gauche, photo
 * studio / scène 3D interactive à droite, fond encre et logotype géant en
 * contour derrière la pièce. Le hero démarre sous le chrome fixe (bandeau +
 * en-tête transparent de l'accueil).
 */
export function HeroSection({ copy }: { copy: Dictionary["hero"] }) {
  return (
    <section
      id="hero"
      aria-labelledby="hero-title"
      className="grain relative isolate -mt-[var(--header-h)] overflow-hidden bg-night text-on-night"
    >
      {/* Halos et profondeur */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_52%_60%_at_72%_44%,rgba(246,246,244,0.09),transparent_68%)]" />
        <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-b from-transparent to-night" />
      </div>

      {/* Logotype géant en contour derrière la pièce (desktop) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 end-[-6vw] hidden select-none items-center lg:flex"
      >
        <span
          className="display text-[17vw] leading-none text-transparent [-webkit-text-stroke:1px_rgba(246,246,244,0.07)]"
          style={{ fontStretch: "125%" }}
        >
          LEBASSTI
        </span>
      </div>

      <div className="shell relative z-10 grid min-h-svh grid-cols-1 pt-[var(--header-h)] lg:grid-cols-12">
        {/* Texte */}
        <motion.div
          variants={container}
          initial="hidden"
          animate="visible"
          className="order-2 flex flex-col justify-center pb-14 pt-4 lg:order-1 lg:col-span-6 lg:py-20 xl:col-span-6 xl:pe-8"
        >
          <h1 id="hero-title" className="display display-hero uppercase text-on-night">
            {copy.titleLines.map((text) => (
              <span key={text} className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
                <motion.span variants={line} className="block">
                  <HeroLine text={text} accent={copy.accentWord} />
                </motion.span>
              </span>
            ))}
          </h1>

          <motion.p
            variants={fade}
            className="mt-7 max-w-md text-pretty text-[15px] leading-relaxed text-on-night-muted sm:text-base"
          >
            {copy.body}
          </motion.p>

          <motion.div variants={fade} className="mt-9 flex flex-wrap items-center gap-3">
            <LocaleLink href="/products" className={buttonClassName({ variant: "inverse", size: "lg", className: "btn-shine" })}>
              {copy.primaryCta}
            </LocaleLink>
          </motion.div>

        </motion.div>

        {/* Scène 3D : en premier sur mobile, à droite sur desktop */}
        <div className="relative order-1 h-[58svh] min-h-[24rem] lg:order-2 lg:col-span-6 lg:h-auto lg:min-h-[42rem]">
          <HeroVisual copy={copy} />
        </div>
      </div>
    </section>
  );
}
