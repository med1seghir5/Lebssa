/**
 * Bandeau supérieur façon Icebug : bande gris clair (#ececec) de 32 px,
 * texte sans-serif 12 px centré, faits de service séparés par des filets.
 * Sur mobile, la ligne défile pour rester lisible.
 */
export function AnnouncementBar({ items }: { items: string[] }) {
  return (
    <div className="relative z-40 h-[var(--banner-h)] overflow-hidden bg-line text-ink">
      {/* Desktop : ligne centrée, comme le site Icebug */}
      <div className="hidden h-full items-center justify-center gap-8 px-6 md:flex">
        {items.map((item) => (
          <span key={item} className="whitespace-nowrap text-xs leading-none tracking-[0.01em]">
            {item}
          </span>
        ))}
      </div>

      {/* Mobile : bandeau défilant (deux copies pour une boucle sans saut) */}
      <div aria-hidden="true" className="marquee flex h-full items-center md:hidden">
        <div className="marquee-track">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 items-center">
              {items.map((item) => (
                <span
                  key={`${copy}-${item}`}
                  className="inline-flex shrink-0 items-center gap-6 whitespace-nowrap px-3 text-xs leading-none tracking-[0.01em]"
                >
                  {item}
                  <span className="size-0.5 bg-ink/50" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
