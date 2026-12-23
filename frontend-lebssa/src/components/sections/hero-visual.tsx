"use client";

import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import Image from "next/image";
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { usePrefersReducedMotion } from "@/hooks/use-media-query";
import type { Dictionary } from "@/i18n/dictionaries/fr";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Aperçu flou (24 px, WebP) de la photo du hero — affiché le temps du chargement. */
const HERO_BLUR =
  "data:image/webp;base64,UklGRsYAAABXRUJQVlA4ILoAAAAQBQCdASoYACAAPtFcpU6oJKMiKAqpABoJaQAD5jM29qk3gWC5e2A6yZ8Z0PwDDgwAAP72jpoOcjKIaMom1UERIjP0p5f4OwX/Q5OrF6u1qU1uGCJB4c65OuQq2S5Y/2Ul1wCBo4xy+9AAF3YNjGt/AT+fcELSy4BheN4bZzutQOJvzBljIp3JepTf6eIv0E4xjSEmmLIKaVCWF5b+JggsQ220M/fqog38BxoLSVWW/sbyfLA7i5qeAAA=";

/**
 * Masque de la photo : les bords (fond charbon) se fondent dans le fond encre du hero.
 * Deux dégradés composés en intersection : fondu haut / bas et fondu gauche / droite.
 */
const PHOTO_MASK =
  "linear-gradient(to bottom, transparent 0%, #000 8%, #000 89%, transparent 100%), linear-gradient(to right, transparent 0%, #000 7%, #000 93%, transparent 100%)";

export interface HeroVisualProps {
  copy: Dictionary["hero"];
}

/**
 * Visuel du hero : uniquement le trio urbain détouré (homme en sweat noir, femme en sweat gris,
 * homme en surchemise), avec parallaxe au pointeur et sortie au défilement. Plus de bascule 3D.
 */
export function HeroVisual({ copy }: HeroVisualProps) {
  const reducedMotion = usePrefersReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);

  // Parallaxe pointeur (valeurs de mouvement : aucun re-render).
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const springX = useSpring(pointerX, { stiffness: 50, damping: 18, mass: 0.7 });
  const springY = useSpring(pointerY, { stiffness: 50, damping: 18, mass: 0.7 });
  const parallaxX = useTransform(springX, [-1, 1], [-12, 12]);
  const parallaxY = useTransform(springY, [-1, 1], [-9, 9]);

  // Sortie de la photo au défilement : montée douce + léger recul, style écrit en rAF.
  useEffect(() => {
    const node = photoRef.current;
    const host = containerRef.current;
    if (!node || !host) {
      return;
    }

    if (reducedMotion) {
      node.style.transform = "";
      node.style.opacity = "";
      return;
    }

    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = host.getBoundingClientRect();
      const exit = Math.min(1, Math.max(0, -rect.top / Math.max(rect.height, 1)));
      node.style.transform = `translate3d(0, ${(exit * 52).toFixed(2)}px, 0) scale(${(1 - exit * 0.05).toFixed(4)})`;
      node.style.opacity = (1 - exit * 0.8).toFixed(3);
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
      node.style.transform = "";
      node.style.opacity = "";
    };
  }, [reducedMotion]);

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (reducedMotion || event.pointerType === "touch") {
      return;
    }
    const host = containerRef.current;
    if (!host) {
      return;
    }
    const rect = host.getBoundingClientRect();
    pointerX.set(Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2)));
    pointerY.set(Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2)));
  };

  const handlePointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative h-full w-full"
    >
      <div ref={photoRef} className="absolute inset-0 will-change-transform">
        <motion.div
          className="absolute inset-0"
          style={{
            x: parallaxX,
            y: parallaxY,
            maskImage: PHOTO_MASK,
            WebkitMaskImage: PHOTO_MASK,
            maskComposite: "intersect",
            WebkitMaskComposite: "source-in",
          }}
        >
          <motion.div
            className="absolute inset-0"
            initial={reducedMotion ? false : { scale: 1.07, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1.8, ease: EASE }}
          >
            <Image
              src="https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/hero/hero-trio-v3.webp"
              alt={copy.photoLabel}
              fill
              preload
              fetchPriority="high"
              sizes="(min-width: 1024px) 55vw, 100vw"
              placeholder="blur"
              blurDataURL={HERO_BLUR}
              className="object-cover object-[50%_20%]"
            />
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}
