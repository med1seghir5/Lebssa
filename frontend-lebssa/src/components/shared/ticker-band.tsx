/**
 * Bandeau défilant de mots-clés éditoriaux (décoratif : le contenu utile est
 * déjà porté par le bandeau d'annonce et le pied de page).
 */
export function TickerBand({ items }: { items: string[] }) {
  return (
    <div aria-hidden="true" className="marquee overflow-hidden border-y border-night-line bg-night py-5 sm:py-6">
      <div className="marquee-track items-center">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0 items-center">
            {items.map((item) => (
              <span
                key={`${copy}-${item}`}
                className="display flex shrink-0 items-center text-[clamp(1.6rem,3.2vw,3rem)] uppercase leading-none text-on-night"
              >
                <span className="px-6 sm:px-8">{item}</span>
                <span className="size-2 shrink-0 bg-signal sm:size-2.5" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
