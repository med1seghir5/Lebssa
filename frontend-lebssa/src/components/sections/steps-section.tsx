import type { Dictionary } from "@/i18n/dictionaries/fr";

/**
 * Le parcours de commande réel (règles métier), présenté en liste éditoriale
 * façon Icebug : ligne mono pour le libellé, grand titre semi-bold, texte gris.
 */
export function StepsSection({ copy }: { copy: Dictionary["steps"] }) {
  return (
    <section aria-labelledby="steps-title" className="border-t border-line bg-canvas">
      <div className="shell py-24 lg:py-36">
        <div className="flex items-end justify-between gap-6 pb-4">
          <p className="font-mono text-xs uppercase tracking-[0.03em] text-ink">{copy.eyebrow}</p>
        </div>
        <h2 id="steps-title" className="display display-xl mt-2 max-w-3xl text-ink">
          {copy.title}
        </h2>

        <ol className="mt-12 border-t border-line">
          {copy.items.map((step, index) => (
            <li
              key={step.title}
              className="grid gap-4 border-b border-line py-8 lg:grid-cols-12 lg:items-baseline lg:gap-8 lg:py-10"
            >
              <p
                aria-hidden="true"
                className="font-mono text-sm leading-none text-ink-muted lg:col-span-2"
              >
                {String(index + 1).padStart(2, "0")}
              </p>
              <h3 className="display display-md text-ink lg:col-span-4">{step.title}</h3>
              <p className="max-w-xl text-sm leading-relaxed text-ink-muted lg:col-span-6">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
