import type { ReactNode } from "react";

/** En-tête commun des écrans d'administration : surtitre, titre, description, actions. */
export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-6">
      <div>
        <p className="eyebrow text-ink-muted">{eyebrow}</p>
        <h1 className="display display-xl mt-5 text-ink">{title}</h1>
        {description ? (
          <p className="mt-4 max-w-xl text-pretty text-[15px] leading-relaxed text-ink-soft">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}
