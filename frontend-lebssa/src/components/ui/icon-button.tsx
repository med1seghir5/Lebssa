import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Variante sombre : pour les en-têtes posés sur photo ou fond encre. */
  tone?: "light" | "dark";
  /** Contour discret (bordure hairline) ou sans bordure. */
  bordered?: boolean;
}

const BASE =
  "relative inline-flex size-9 shrink-0 items-center justify-center rounded-xs transition-colors duration-200 ease-[var(--ease-out-expo)] disabled:pointer-events-none disabled:opacity-40";

const TONES = {
  light: {
    plain: "text-ink hover:bg-paper",
    bordered: "border border-line-strong text-ink hover:border-ink hover:bg-ink hover:text-canvas",
  },
  dark: {
    plain: "text-on-night hover:bg-white/10",
    bordered:
      "border border-on-night/30 text-on-night hover:border-on-night hover:bg-on-night hover:text-ink",
  },
} as const;

export function iconButtonClassName({
  tone = "light",
  bordered = false,
  className,
}: { tone?: "light" | "dark"; bordered?: boolean; className?: string } = {}): string {
  return cn(BASE, TONES[tone][bordered ? "bordered" : "plain"], className);
}

export function IconButton({
  tone = "light",
  bordered = false,
  className,
  type = "button",
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={iconButtonClassName({ tone, bordered, className })}
      {...rest}
    />
  );
}
