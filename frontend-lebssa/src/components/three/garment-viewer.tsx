"use client";

import { motion } from "motion/react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { useHydrated } from "@/hooks/use-hydrated";
import { usePrefersReducedMotion } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { Pause, Play, Rotate } from "@/components/ui/icons";
import { ModelErrorBoundary } from "./model-error-boundary";
import type { GarmentModelKey } from "./model-config";
import type { RecolorPalette } from "./recolor-texture";

const GarmentViewerScene = dynamic(() => import("./garment-viewer-scene"), {
  ssr: false,
});

export interface ViewerLabels {
  viewerLabel: string;
  dragToRotate: string;
  resetView: string;
  autoRotate: string;
  pauseRotate: string;
  loading: string;
  fallbackText: string;
}

export interface GarmentViewerProps {
  model: GarmentModelKey;
  palette?: RecolorPalette | null;
  paletteKey?: string;
  labels: ViewerLabels;
  className?: string;
}

const CONTROL =
  "inline-flex h-9 items-center gap-2 rounded-full border border-on-night/25 bg-night/50 px-3.5 text-[10px] font-bold uppercase tracking-[0.14em] text-on-night transition-colors duration-300 hover:border-on-night hover:bg-on-night hover:text-ink";

/**
 * Visionneuse 3D encadrée (page produit, atelier) : chargée à la demande,
 * mise en pause hors écran, contrôles sobres (rotation auto, recentrage).
 */
export function GarmentViewer({
  model,
  palette = null,
  paletteKey = "original",
  labels,
  className,
}: GarmentViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hydrated = useHydrated();
  const [nearView, setNearView] = useState(false);
  const [active, setActive] = useState(true);
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [resetKey, setResetKey] = useState(0);
  const reducedMotion = usePrefersReducedMotion();
  const rotating = autoRotate && !reducedMotion;

  // Clé de chargement : changer de modèle ou de teinte invalide l'état « prêt ».
  const loadKey = `${model}:${paletteKey}`;
  const ready = readyKey === loadKey;

  // Le moteur n'est chargé que lorsque la visionneuse approche du viewport.
  useEffect(() => {
    const node = containerRef.current;
    if (!node) {
      return;
    }

    if (typeof IntersectionObserver === "undefined") {
      const timer = window.setTimeout(() => {
        setNearView(true);
        setActive(true);
      }, 0);
      return () => window.clearTimeout(timer);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) {
          return;
        }
        if (entry.isIntersecting) {
          setNearView(true);
        }
        setActive(entry.isIntersecting);
      },
      { rootMargin: "240px 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Monté seulement après hydratation et à l'approche du viewport.
  const mounted = hydrated && nearView;
  const handleReady = useCallback(() => setReadyKey(loadKey), [loadKey]);

  return (
    <div
      ref={containerRef}
      className={cn("relative h-full w-full overflow-hidden bg-night text-on-night", className)}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_45%,rgba(244,242,236,0.10),transparent_72%)]"
      />

      {mounted ? (
        <ModelErrorBoundary
          fallback={
            <div className="absolute inset-0 grid place-items-center px-8 text-center">
              <p className="max-w-xs text-xs leading-relaxed text-on-night-muted">{labels.fallbackText}</p>
            </div>
          }
        >
          <motion.div
            className="absolute inset-0"
            initial={false}
            animate={{ opacity: ready ? 1 : 0 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          >
            <GarmentViewerScene
              model={model}
              palette={palette}
              paletteKey={paletteKey}
              autoRotate={autoRotate}
              reducedMotion={reducedMotion}
              active={active}
              resetKey={resetKey}
              fallbackText={labels.fallbackText}
              ariaLabel={labels.viewerLabel}
              onReady={handleReady}
            />
          </motion.div>
        </ModelErrorBoundary>
      ) : null}

      {!ready ? (
        <span className="eyebrow pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-on-night-muted">
          {labels.loading}
        </span>
      ) : null}

      <div className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between gap-3 p-4 sm:p-5">
        <p className="eyebrow pointer-events-none hidden items-center gap-2 text-on-night-muted sm:flex">
          <Rotate className="size-4" />
          {labels.dragToRotate}
        </p>
        <div className="ms-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRotate((value) => !value)}
            aria-pressed={rotating}
            className={CONTROL}
          >
            {rotating ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
            {rotating ? labels.pauseRotate : labels.autoRotate}
          </button>
          <button type="button" onClick={() => setResetKey((key) => key + 1)} className={CONTROL}>
            <Rotate className="size-3.5" />
            {labels.resetView}
          </button>
        </div>
      </div>
    </div>
  );
}
