"use client";

import { cn } from "@/lib/utils";
import { Minus, Plus } from "./icons";

export interface QuantityStepperProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
  labels: { decrease: string; increase: string; quantity?: string };
  disabled?: boolean;
  className?: string;
}

/** Sélecteur de quantité en pilule : − valeur + */
export function QuantityStepper({
  value,
  min = 1,
  max = 99,
  onChange,
  labels,
  disabled = false,
  className,
}: QuantityStepperProps) {
  const step = (delta: number) => {
    const next = Math.min(max, Math.max(min, value + delta));
    if (next !== value) {
      onChange(next);
    }
  };

  return (
    <div
      className={cn(
        "inline-flex h-11 items-center rounded-full border border-line-strong",
        disabled && "opacity-50",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => step(-1)}
        disabled={disabled || value <= min}
        aria-label={labels.decrease}
        className="grid size-11 place-items-center rounded-full text-ink transition-colors hover:text-signal-deep disabled:pointer-events-none disabled:opacity-30"
      >
        <Minus className="size-4" />
      </button>
      <span
        aria-live="polite"
        aria-label={labels.quantity}
        className="min-w-8 text-center text-sm font-semibold tabular-nums"
      >
        {value}
      </span>
      <button
        type="button"
        onClick={() => step(1)}
        disabled={disabled || value >= max}
        aria-label={labels.increase}
        className="grid size-11 place-items-center rounded-full text-ink transition-colors hover:text-signal-deep disabled:pointer-events-none disabled:opacity-30"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}
