import Image from "next/image";
import { buttonClassName } from "@/components/ui/button";
import { ArrowEnd } from "@/components/ui/icons";
import type { Dictionary } from "@/i18n/dictionaries/fr";
import { LocaleLink } from "@/i18n/link";

/**
 * Manifeste façon ModuleEditorialHighlight d'Icebug : visuel plein écran
 * assombri, étiquette mono à gauche, grand statement semi-bold au centre,
 * bouton contour blanc à droite ; les trois valeurs suivent sur filets fins.
 */
export function ManifestoSection({ copy }: { copy: Dictionary["manifesto"] }) {
  return (
    <>
      <section
        aria-labelledby="manifesto-title"
        className="relative isolate overflow-hidden bg-night text-white"
      >
        <Image
          src="https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/hero/mannequin.webp"
          alt=""
          fill
          sizes="100vw"
          className="object-cover object-[50%_28%] opacity-60"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.25),rgba(0,0,0,0.6))]"
        />

        <div className="shell relative z-10 flex min-h-[72svh] flex-col justify-center py-24 lg:min-h-[calc(100svh-var(--header-h))] lg:py-36">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
            <p className="eyebrow text-white/85 lg:col-span-3 lg:self-start">{copy.eyebrow}</p>

            <div className="lg:col-span-6">
              <h2 id="manifesto-title" className="display display-lg max-w-[18ch] text-white">
                {copy.title}
              </h2>
              <div className="mt-6 max-w-[40ch] space-y-3 text-sm leading-relaxed text-white/80">
                {copy.body.map((paragraph, index) => (
                  <p key={index} className="text-pretty">
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>

            <div className="lg:col-span-3 lg:justify-self-end">
              <LocaleLink
                href="/products"
                className={buttonClassName({ variant: "outline-inverse", size: "lg" })}
              >
                {copy.cta}
                <ArrowEnd className="size-4" />
              </LocaleLink>
            </div>
          </div>
        </div>
      </section>

      <section aria-label={copy.eyebrow} className="bg-canvas">
        <div className="shell py-20 lg:py-28">
          <ul className="grid border-t border-line sm:grid-cols-3">
            {copy.values.map((value, index) => (
              <li
                key={value.title}
                className="border-b border-line py-8 sm:border-b-0 sm:border-e sm:pe-8 sm:last:border-e-0 lg:py-10"
              >
                <p className="label-micro text-ink-muted">{String(index + 1).padStart(2, "0")}</p>
                <h3 className="display display-sm mt-4 max-w-[16ch] text-ink">{value.title}</h3>
                <p className="mt-2 max-w-xs text-[13px] leading-relaxed text-ink-muted">
                  {value.body}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
