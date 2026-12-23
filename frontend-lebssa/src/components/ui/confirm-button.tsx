"use client";

import { useState } from "react";
import { Button, type ButtonSize, type ButtonVariant } from "./button";
import { Spinner } from "./spinner";

export interface ConfirmButtonProps {
  label: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  pending?: boolean;
  disabled?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

/** Action destructrice en deux temps : un clic demande confirmation, pas de `window.confirm`. */
export function ConfirmButton({
  label,
  confirmLabel,
  cancelLabel,
  onConfirm,
  pending = false,
  disabled = false,
  variant = "outline",
  size = "sm",
  className,
}: ConfirmButtonProps) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        disabled={disabled || pending}
        onClick={() => setConfirming(true)}
      >
        {label}
      </Button>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="primary"
        size={size}
        disabled={pending}
        onClick={() => {
          setConfirming(false);
          onConfirm();
        }}
      >
        {pending ? <Spinner /> : null}
        {confirmLabel}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size={size}
        disabled={pending}
        onClick={() => setConfirming(false)}
      >
        {cancelLabel}
      </Button>
    </span>
  );
}
