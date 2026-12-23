"use client";

import {
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { Eye, EyeOff } from "./icons";

export interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  /** Élément posé à la fin du champ (bouton d'œil, unité…). */
  trailing?: ReactNode;
  /** Classes du conteneur externe (largeur, grille…). */
  containerClassName?: string;
}

/**
 * Champ souligné (aucune boîte) : le trait inférieur s'épaissit en couleur signal au focus.
 */
export function Field({
  label,
  error,
  hint,
  trailing,
  containerClassName,
  className,
  id,
  ...rest
}: FieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const hasMessage = Boolean(error || hint);

  return (
    <div className={cn("group/field", containerClassName)} data-invalid={error ? "true" : undefined}>
      <label htmlFor={inputId} className="eyebrow block text-ink-soft">
        {label}
      </label>
      <div
        className={cn(
          "relative mt-2 flex items-center border-b transition-colors duration-300",
          error ? "border-danger" : "border-line-strong focus-within:border-ink hover:border-ink",
        )}
      >
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={hasMessage ? messageId : undefined}
          className={cn(
            "peer h-12 w-full min-w-0 bg-transparent pe-2 text-[15px] text-ink placeholder:text-ink-faint focus:outline-none disabled:opacity-50",
            className,
          )}
          {...rest}
        />
        {trailing}
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-0 -bottom-px h-[2px] origin-left scale-x-0 transition-transform duration-500 ease-[var(--ease-out-expo)] group-focus-within/field:scale-x-100 rtl:origin-right",
            error ? "bg-danger" : "bg-signal",
          )}
        />
      </div>
      {error ? (
        <p id={messageId} role="alert" className="mt-2 text-xs leading-relaxed text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="mt-2 text-xs leading-relaxed text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export interface TextareaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  hint?: string;
  containerClassName?: string;
}

/** Champ multiligne, même traitement souligné que `Field`. */
export function TextareaField({
  label,
  error,
  hint,
  containerClassName,
  className,
  id,
  rows = 4,
  ...rest
}: TextareaFieldProps) {
  const autoId = useId();
  const textareaId = id ?? autoId;
  const messageId = `${textareaId}-message`;

  return (
    <div className={cn("group/field", containerClassName)}>
      <label htmlFor={textareaId} className="eyebrow block text-ink-soft">
        {label}
      </label>
      <div
        className={cn(
          "relative mt-2 border-b transition-colors duration-300",
          error ? "border-danger" : "border-line-strong focus-within:border-ink hover:border-ink",
        )}
      >
        <textarea
          id={textareaId}
          rows={rows}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? messageId : undefined}
          className={cn(
            "w-full resize-y bg-transparent py-3 text-[15px] leading-relaxed text-ink placeholder:text-ink-faint focus:outline-none",
            className,
          )}
          {...rest}
        />
      </div>
      {error ? (
        <p id={messageId} role="alert" className="mt-2 text-xs leading-relaxed text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="mt-2 text-xs leading-relaxed text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export interface CheckboxFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

/** Case à cocher avec libellé, alignée sur le style des champs. */
export function CheckboxField({ label, className, id, ...rest }: CheckboxFieldProps) {
  const autoId = useId();
  const checkboxId = id ?? autoId;
  return (
    <label htmlFor={checkboxId} className={cn("inline-flex cursor-pointer items-center gap-3 text-sm text-ink", className)}>
      <input
        id={checkboxId}
        type="checkbox"
        className="size-4 shrink-0 cursor-pointer accent-ink"
        {...rest}
      />
      <span>{label}</span>
    </label>
  );
}

export type PasswordFieldProps = Omit<FieldProps, "type" | "trailing">;

/** Champ mot de passe avec bascule de visibilité accessible. */
export function PasswordField(props: PasswordFieldProps) {
  const { dict } = useI18n();
  const [visible, setVisible] = useState(false);

  return (
    <Field
      {...props}
      type={visible ? "text" : "password"}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? dict.common.hidePassword : dict.common.showPassword}
          aria-pressed={visible}
          className="-me-1 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:text-ink"
        >
          {visible ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
        </button>
      }
    />
  );
}
