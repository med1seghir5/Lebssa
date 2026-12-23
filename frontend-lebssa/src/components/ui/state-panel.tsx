import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface StatePanelProps {
  eyebrow?: string;
  title: string;
  body?: string;
  action?: ReactNode;
  tone?: "light" | "dark";
  /** Encadré (état de section) ou ouvert (état pleine page). */
  framed?: boolean;
  className?: string;
  role?: "status" | "alert";
}

/**
 * État vide / indisponible / erreur : un point signal, un titre d'affichage,
 * un texte court et au plus une action. Jamais d'illustration générique.
 */
export function StatePanel({
  eyebrow,
  title,
  body,
  action,
  tone = "light",
  framed = true,
  className,
  role = "status",
}: StatePanelProps) {
  const dark = tone === "dark";

  return (
    <div
      role={role}
      className={cn(
        "flex flex-col items-center px-6 py-16 text-center sm:py-20",
        framed && (dark ? "border border-night-line bg-night-soft" : "border border-line bg-canvas"),
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "grid size-11 place-items-center rounded-full border",
          dark ? "border-night-line" : "border-line",
        )}
      >
        <span className="size-1.5 rounded-full bg-signal" />
      </span>
      {eyebrow ? (
        <p className={cn("eyebrow mt-6", dark ? "text-on-night-muted" : "text-ink-muted")}>
          {eyebrow}
        </p>
      ) : null}
      <h2
        className={cn(
          "display display-md mt-4 max-w-lg",
          dark ? "text-on-night" : "text-ink",
        )}
      >
        {title}
      </h2>
      {body ? (
        <p
          className={cn(
            "mt-4 max-w-md text-pretty text-[15px] leading-relaxed",
            dark ? "text-on-night-muted" : "text-ink-soft",
          )}
        >
          {body}
        </p>
      ) : null}
      {action ? <div className="mt-8 flex flex-wrap items-center justify-center gap-3">{action}</div> : null}
    </div>
  );
}
