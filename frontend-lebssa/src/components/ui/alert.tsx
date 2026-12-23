import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { AlertIcon, Check, InfoIcon } from "./icons";

type AlertTone = "error" | "success" | "info" | "warning";

const TONES: Record<AlertTone, string> = {
  error: "border-danger/40 bg-danger-soft text-danger",
  success: "border-success/30 bg-success-soft text-success",
  warning: "border-warning/30 bg-warning-soft text-warning",
  info: "border-line-strong bg-paper text-ink-soft",
};

/** Message en ligne (retour de formulaire, erreur de chargement non bloquante). */
export function Alert({
  tone = "info",
  children,
  className,
  role,
}: {
  tone?: AlertTone;
  children: ReactNode;
  className?: string;
  role?: "alert" | "status";
}) {
  const Icon = tone === "success" ? Check : tone === "error" ? AlertIcon : InfoIcon;

  return (
    <div
      role={role ?? (tone === "error" ? "alert" : "status")}
      className={cn(
        "flex items-start gap-3 border-s-2 px-4 py-3 text-[13px] leading-relaxed",
        TONES[tone],
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
