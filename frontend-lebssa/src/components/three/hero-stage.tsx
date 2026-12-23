"use client";

import { motion } from "motion/react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/hooks/use-media-query";
import { clamp } from "@/lib/utils";
import { ModelErrorBoundary } from "./model-error-boundary";

const HeroGarmentScene = dynamic(() => import("./hero-garment-scene"), {
  ssr: false,
});

export interface HeroStageProps {
  stageLabel: string;
  loadingLabel: string;
  fallbackNote: string;
}

/** Voile de chargement / repli : halo radial et libellé discret, jamais de spinner criard. */
function StageVeil({ label }: { label?: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(ellipse_55%_50%_at_50%_46%,rgba(244,242,236,0.12),transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="display absolute inset-0 grid select-none place-items-center text-[26vw] leading-none text-transparent [-webkit-text-stroke:1px_rgba(244,242,236,0.13)] sm:text-[13rem]"
      >
        LEBSSA
      </div>
      {label ? (
        <div className="absolute inset-x-0 bottom-8 flex justify-center">
          <span className="eyebrow flex items-center gap-2 text-on-night-muted">
            <span aria-hidden="true" className="size-1.5 animate-pulse rounded-full bg-signal" />
            {label}
          </span>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Enveloppe client de la scène du hero : charge le moteur 3D à la demande,
 * met le rendu en pause hors écran et pilote la sortie de la pièce au défilement.
 */
export function HeroStage({ stageLabel, loadingLabel, fallbackNote }: HeroStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const exitRef = useRef(0);
  const [active, setActive] = useState(true);
  const [ready, setReady] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  // Progression de sortie du hero : 0 tant qu'il est en haut, 1 quand il a défilé d'une hauteur.
  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      const node = containerRef.current;
      if (!node) {
        return;
      }
      const rect = node.getBoundingClientRect();
      exitRef.current = clamp(-rect.top / Math.max(rect.height, 1), 0, 1);
    };

    const schedule = () => {
      if (!frame) {
        frame = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, []);

  // Pause du rendu dès que la scène quitte le viewport (économie GPU / batterie).
  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setActive(entry.isIntersecting);
        }
      },
      { rootMargin: "120px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const handleReady = useCallback(() => setReady(true), []);

  return (
    <div ref={containerRef} className="absolute inset-0">
      <StageVeil label={ready ? undefined : loadingLabel} />
      <motion.div
        className="absolute inset-0"
        initial={false}
        animate={{ opacity: ready ? 1 : 0 }}
        transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
      >
        <ModelErrorBoundary fallback={<StageVeil label={fallbackNote} />}>
          <HeroGarmentScene
            exitProgressRef={exitRef}
            reducedMotion={reducedMotion}
            active={active}
            fallbackText={fallbackNote}
            ariaLabel={stageLabel}
            onReady={handleReady}
          />
        </ModelErrorBoundary>
      </motion.div>
    </div>
  );
}
