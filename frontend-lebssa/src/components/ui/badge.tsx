import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type BadgeTone = "neutral" | "dark" | "signal" | "outline" | "success" | "danger" | "warning";

const TONES: Record<BadgeTone, string> = {
  neutral: "bg-paper text-ink-soft",
  dark: "bg-ink text-canvas",
  signal: "bg-signal text-white",
  outline: "border border-line-strong text-ink",
  success: "bg-success-soft text-success",
  danger: "bg-danger-soft text-danger",
  warning: "bg-warning-soft text-warning",
};

/** Étiquette micro en capitales (facon étiquette cousue), angles quasi carrés. */
export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "label-micro inline-flex h-5 items-center rounded-xs px-1.5 align-middle",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
