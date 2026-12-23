"use client";

import { useId, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { ChevronDown } from "./icons";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: SelectOption[];
  containerClassName?: string;
}

/** Select souligné, cohérent avec `Field` (formulaires). */
export function SelectField({
  label,
  error,
  options,
  containerClassName,
  className,
  id,
  ...rest
}: SelectFieldProps) {
  const autoId = useId();
  const selectId = id ?? autoId;

  return (
    <div className={cn("group/field", containerClassName)}>
      {label ? (
        <label htmlFor={selectId} className="eyebrow block text-ink-soft">
          {label}
        </label>
      ) : null}
      <div
        className={cn(
          "relative mt-2 border-b transition-colors duration-300",
          error ? "border-danger" : "border-line-strong focus-within:border-ink hover:border-ink",
        )}
      >
        <select
          id={selectId}
          aria-invalid={error ? true : undefined}
          className={cn(
            "h-12 w-full appearance-none bg-transparent pe-9 text-[15px] text-ink focus:outline-none",
            className,
          )}
          {...rest}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute end-1 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
        />
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Select compact en pilule (tri, filtres de liste). */
export function SelectPill({
  options,
  className,
  "aria-label": ariaLabel,
  ...rest
}: SelectFieldProps) {
  return (
    <div className={cn("relative inline-flex", className)}>
      <select
        aria-label={ariaLabel}
        className="h-10 w-full cursor-pointer appearance-none rounded-xs border border-line-strong bg-canvas ps-4 pe-9 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-ink transition-colors hover:border-ink focus:border-ink focus:outline-none"
        {...rest}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute end-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-muted"
      />
    </div>
  );
}
