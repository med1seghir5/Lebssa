"use client";

import { useEffect } from "react";

/** Même balayage que `@keyframes btn-shine` de globals.css (idée : Magic UI, github.com/magicuidesign/magicui, MIT). */
const KEYFRAMES: Keyframe[] = [
  { opacity: 0, transform: "translateX(-160%) skewX(-18deg)" },
  { opacity: 1, offset: 0.15 },
  { opacity: 1, offset: 0.7 },
  { opacity: 0, transform: "translateX(320%) skewX(-18deg)" },
];

/**
 * Fait passer le reflet `.btn-shine` une seule fois, quand le bouton d'action
 * arrive à l'écran, et un seul bouton à la fois (idée de Magic UI,
 * https://github.com/magicuidesign/magicui, licence MIT).
 * Passe par l'API Web Animations sur le pseudo-élément : aucun attribut ni
 * classe n'est posé sur le DOM de React (pas de conflit d'hydratation).
 * Sous `prefers-reduced-motion: reduce`, rien n'est observé.
 */
export function ShineDirector() {
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) {
      return;
    }

    const seen = new WeakSet<Element>();
    const queue: Element[] = [];
    const running = new Set<Animation>();
    let current: Element | null = null;
    let observer: IntersectionObserver | null = null;
    let mutations: MutationObserver | null = null;
    let frame = 0;
    let idle = 0;

    const inView = (el: Element) => {
      const rect = el.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < window.innerHeight;
    };

    const next = () => {
      current = null;
      while (queue.length > 0) {
        const el = queue.shift();
        if (el && el.isConnected && inView(el)) {
          light(el);
          return;
        }
      }
    };

    const light = (el: Element) => {
      current = el;
      if (typeof el.animate !== "function") {
        next();
        return;
      }
      let animation: Animation;
      try {
        animation = el.animate(KEYFRAMES, {
          duration: 900,
          easing: "cubic-bezier(0.2, 0, 0, 1)",
          pseudoElement: "::after",
        });
      } catch {
        next();
        return;
      }
      running.add(animation);
      animation.finished
        .catch(() => undefined)
        .finally(() => {
          running.delete(animation);
          if (current === el) next();
        });
    };

    const start = () => {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            observer?.unobserve(entry.target);
            if (current && !current.isConnected) current = null;
            if (current) {
              queue.push(entry.target);
            } else {
              light(entry.target);
            }
          }
        },
        { threshold: 0.4 },
      );

      const scan = () => {
        document.querySelectorAll(".btn-shine").forEach((el) => {
          if (seen.has(el)) return;
          seen.add(el);
          observer?.observe(el);
        });
      };

      const scheduleScan = () => {
        if (frame) return;
        frame = window.requestAnimationFrame(() => {
          frame = 0;
          scan();
        });
      };

      scan();
      mutations = new MutationObserver(scheduleScan);
      mutations.observe(document.body, { childList: true, subtree: true });
    };

    // Attend la fin de l'hydratation (chargement complet + repos) avant d'observer.
    const onLoad = () => {
      idle = window.requestIdleCallback ? window.requestIdleCallback(start, { timeout: 1200 }) : window.setTimeout(start, 300);
    };

    if (document.readyState === "complete") {
      onLoad();
    } else {
      window.addEventListener("load", onLoad, { once: true });
    }

    return () => {
      window.removeEventListener("load", onLoad);
      if (idle) {
        if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
        window.clearTimeout(idle);
      }
      if (frame) window.cancelAnimationFrame(frame);
      observer?.disconnect();
      mutations?.disconnect();
      running.forEach((animation) => animation.cancel());
    };
  }, []);

  return null;
}
