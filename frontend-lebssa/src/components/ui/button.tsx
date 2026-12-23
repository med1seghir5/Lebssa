import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "inverse"
  | "outline"
  | "outline-inverse"
  | "ghost"
  | "ghost-inverse"
  | "link";

export type ButtonSize = "sm" | "md" | "lg";

/* Boutons Icebug : mono 12 px en capitales, angles quasi carrés, transitions courtes. */
const BASE =
  "group/btn relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-xs font-mono text-xs font-normal uppercase transition-[background-color,color,border-color,opacity,translate] duration-200 ease-[var(--ease-out-expo)] active:translate-y-px disabled:pointer-events-none disabled:opacity-50";

const VARIANTS: Record<ButtonVariant, string> = {
  /* Action principale : inversion encre / fond (noir sur blanc, clair sur sombre). */
  primary: "border border-ink bg-ink text-canvas hover:bg-ink/90",
  /* Variante blanche d'Icebug sur fond sombre : blanc → encre au survol. */
  inverse: "border border-white bg-white text-night hover:border-ink hover:bg-ink hover:text-canvas",
  outline: "border border-ink bg-transparent text-ink hover:bg-ink hover:text-canvas",
  /* Contour blanc translucide : reste transparent au survol, comme Icebug. */
  "outline-inverse":
    "border border-white/50 bg-transparent text-white hover:border-white hover:bg-white/10",
  ghost: "text-ink hover:bg-ink hover:text-canvas",
  "ghost-inverse": "text-white hover:bg-white hover:text-night",
  link: "px-0 text-ink underline underline-offset-4 hover:no-underline",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-8 px-4 text-[11px]",
  md: "h-12 px-6",
  lg: "h-15 px-9",
};

/** Classes publiques pour appliquer l'apparence d'un bouton à un `<Link>` ou `<a>`. */
export function buttonClassName({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return cn(BASE, VARIANTS[variant], variant === "link" ? "" : SIZES[size], className);
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...rest
}: ButtonProps) {
  return <button type={type} className={buttonClassName({ variant, size, className })} {...rest} />;
}
