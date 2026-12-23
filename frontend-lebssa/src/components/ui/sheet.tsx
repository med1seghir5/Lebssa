"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { useHydrated } from "@/hooks/use-hydrated";
import { createPortal } from "react-dom";
import { useLockBodyScroll } from "@/hooks/use-lock-body-scroll";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { Close } from "./icons";
import { IconButton } from "./icon-button";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const EASE = [0.16, 1, 0.3, 1] as const;

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  /** Libellé accessible de la boîte de dialogue (souvent le titre visible). */
  title: string;
  closeLabel: string;
  children: ReactNode;
  footer?: ReactNode;
  side?: "end" | "start";
  size?: "md" | "lg";
  /** `dark` : panneau encre (menu mobile). */
  tone?: "light" | "dark";
  /** Masque le bandeau de titre standard (la navigation mobile gère son propre en-tête). */
  hideHeader?: boolean;
}

/**
 * Tiroir latéral (panier, navigation mobile, filtres) : portail, voile, verrouillage
 * du défilement, piège de focus et fermeture par Échap. Le sens d'ouverture suit la langue.
 */
export function Sheet({
  open,
  onClose,
  title,
  closeLabel,
  children,
  footer,
  side = "end",
  size = "md",
  tone = "light",
  hideHeader = false,
}: SheetProps) {
  const { dir } = useI18n();
  const panelRef = useRef<HTMLDivElement>(null);
  const hydrated = useHydrated();

  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    const focusables = panel ? Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)) : [];
    (focusables[0] ?? panel)?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }

      if (event.key !== "Tab" || !panel) {
        return;
      }

      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) {
        event.preventDefault();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus({ preventScroll: true });
    };
  }, [open, onClose]);

  if (!hydrated) {
    return null;
  }

  // Le panneau entre par le bord logique : à droite en LTR, à gauche en RTL.
  const edgeIsRight = side === "end" ? dir === "ltr" : dir === "rtl";
  const offscreen = edgeIsRight ? "100%" : "-100%";

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="sheet"
          className="fixed inset-0 z-[70]"
          initial="hidden"
          animate="visible"
          exit="hidden"
        >
          <motion.div
            aria-hidden="true"
            onClick={onClose}
            variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
            transition={{ duration: 0.4, ease: EASE }}
            className="absolute inset-0 bg-night/60"
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            variants={{ hidden: { x: offscreen }, visible: { x: "0%" } }}
            transition={{ duration: 0.55, ease: EASE }}
            className={cn(
              "absolute inset-y-0 flex w-full flex-col shadow-[0_0_80px_rgba(0,0,0,0.28)] outline-none",
              tone === "dark" ? "bg-night text-on-night" : "bg-canvas text-ink",
              edgeIsRight ? "end-0" : "start-0",
              size === "lg" ? "max-w-[34rem]" : "max-w-[26rem]",
            )}
          >
            {hideHeader ? null : (
              <div
                className={cn(
                  "flex items-center justify-between gap-4 border-b px-6 py-4",
                  tone === "dark" ? "border-night-line" : "border-line",
                )}
              >
                <h2 className="eyebrow">{title}</h2>
                <IconButton onClick={onClose} aria-label={closeLabel} tone={tone === "dark" ? "dark" : "light"}>
                  <Close />
                </IconButton>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
            {footer ? (
              <div className={cn("border-t px-6 py-5", tone === "dark" ? "border-night-line" : "border-line")}>
                {footer}
              </div>
            ) : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
