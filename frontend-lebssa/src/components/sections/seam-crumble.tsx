"use client";

/*
 * Effet « Crumble » : le bas de la section sombre s'effrite en carrés qui
 * tombent sur la section claire suivante ; en remontant, ils reviennent.
 * Adapté de la variante 02 de https://github.com/codrops/SeamTransitions
 * (Codrops — Manoela Ilic, licence MIT ; voir LICENSE.SeamTransitions.md).
 * GSAP + Physics2DPlugin (licence gratuite GSAP « Standard No Charge »).
 * Écarts avec la démo : pas de ScrollSmoother (défilement natif du site),
 * carrés teintés depuis le fond de la section amont (pas de photo de hero),
 * une seule jonction par page, rien en mouvement réduit.
 */

import gsap from "gsap";
import { Physics2DPlugin } from "gsap/Physics2DPlugin";
import { useEffect, useRef } from "react";

const GRAVITY = 1200; // px/s²
const MARGIN = 32; // px gardés libres autour du texte et des photos

interface Square {
  left: number;
  top: number;
  size: number;
  colour: string;
  x: number;
  y: number;
  rotation: number;
  opacity: number;
  at: number;
  out: boolean;
  tl?: gsap.core.Timeline;
}

/** Position dans le document, sans tenir compte des transformations. */
function docTop(el: HTMLElement): number {
  let y = 0;
  let node: HTMLElement | null = el;
  while (node) {
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return y;
}

function parseColour(value: string, fallback: [number, number, number]): [number, number, number] {
  const match = value.match(/rgba?\(([^)]+)\)/);
  if (!match?.[1]) {
    return fallback;
  }
  const parts = match[1].split(",").map((part) => parseFloat(part));
  if (parts[3] === 0) {
    return fallback;
  }
  return [parts[0] ?? fallback[0], parts[1] ?? fallback[1], parts[2] ?? fallback[2]];
}

export interface SeamCrumbleProps {
  /** Section sombre au-dessus de la jonction (id sans « # »). */
  fromId: string;
  /** Section claire en dessous (id sans « # »). */
  toId: string;
}

export function SeamCrumble({ fromId, toId }: SeamCrumbleProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const from = document.getElementById(fromId);
    const to = document.getElementById(toId);
    if (!host || !from || !to) {
      return;
    }
    // Mouvement réduit : le bord reste droit, aucun canvas.
    // shortcut: mouvement réduit et thème lus au montage, un changement en cours de visite demande un rechargement.
    // (Les couleurs des carrés et des trous sont relues à chaque reconstruction, pas à chaque changement de thème.)
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    gsap.registerPlugin(Physics2DPlugin);

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }
    host.appendChild(canvas);

    let squares: Square[] = [];
    let unit = 0;
    let edge = 0;
    let below = 0;
    let dpr = 1;
    let dirty = true;
    let built = "";
    let edgeDoc = 0;
    let travel = 0;
    let lastTravel = NaN;
    let paper = "#ffffff";
    let base: [number, number, number] = [38, 38, 38];
    let frame = 0;
    let resizeFrame = 0;

    const update = (animate = true) => {
      squares.forEach((square) => {
        if (!square.tl) return;
        const out = travel > square.at;
        if (out === square.out) return;
        square.out = out;
        if (!animate) square.tl.progress(out ? 1 : 0);
        else if (out) square.tl.timeScale(1).play();
        else square.tl.timeScale(2).reverse();
      });
      dirty = true;
    };

    const build = () => {
      const width = host.clientWidth;
      const fromTop = docTop(from);
      const fromBottom = from.offsetHeight;
      edgeDoc = docTop(host);

      // Espace libre : pas plus haut que le dernier contenu de la section
      // sombre, pas plus bas que le premier texte de la section claire.
      let contentBottom = 0;
      from.querySelectorAll<HTMLElement>("h2, p, li").forEach((el) => {
        contentBottom = Math.max(contentBottom, docTop(el) + el.offsetHeight - fromTop);
      });
      const roomUp = Math.max(0, fromBottom - contentBottom - MARGIN);
      const heading = to.querySelector<HTMLElement>("h2");
      const firstText = heading ? docTop(heading) : docTop(to) + 64;
      const roomDown = Math.max(0, firstText - edgeDoc - MARGIN);
      const maxUnit = Math.floor(roomUp / 8);
      if (maxUnit < 4) {
        squares.forEach((square) => square.tl?.kill());
        squares = [];
        canvas.width = 0;
        canvas.height = 0;
        return;
      }

      const nextUnit = Math.min(
        Math.round(gsap.utils.clamp(10, 18, width / 80)),
        maxUnit,
      );
      const fromBg = getComputedStyle(from).backgroundColor;
      const toBg = getComputedStyle(to).backgroundColor;
      const key = [width, Math.round(roomDown), nextUnit, fromBg, toBg].join("|");
      if (key === built) {
        return;
      }
      built = key;

      squares.forEach((square) => square.tl?.kill());
      unit = nextUnit;
      const block = unit * 4;
      edge = block * 2;
      below = Math.round(roomDown);
      host.style.setProperty("--above", `${edge}px`);
      host.style.setProperty("--below", `${below}px`);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round((edge + below) * dpr);

      base = parseColour(fromBg, [38, 38, 38]);
      const paperRgb = parseColour(toBg, [255, 255, 255]);
      paper = `rgb(${paperRgb[0]}, ${paperRgb[1]}, ${paperRgb[2]})`;

      // Chaque bloc peut casser en quatre carrés, et ceux-ci en quatre
      // miettes, plus souvent près du bord.
      squares = [];
      const lay = (left: number, topPos: number, size: number) => {
        const low = (topPos + size) / edge;
        if (size > unit && Math.random() < low - (size < block ? 0.55 : 0.3)) {
          const half = size / 2;
          [0, half].forEach((dy) => [0, half].forEach((dx) => lay(left + dx, topPos + dy, half)));
        } else {
          const tone = gsap.utils.random(0.72, 1.12);
          const r = Math.round(Math.min(255, base[0] * tone));
          const g = Math.round(Math.min(255, base[1] * tone));
          const b = Math.round(Math.min(255, base[2] * tone));
          squares.push({
            left,
            top: topPos,
            size,
            colour: `rgb(${r}, ${g}, ${b})`,
            x: 0,
            y: 0,
            rotation: 0,
            opacity: 1,
            at: 0,
            out: false,
          });
        }
      };
      for (let topPos = 0; topPos < edge; topPos += block) {
        for (let left = 0; left < width; left += block) lay(left, topPos, block);
      }

      // Ce qui tombe, et dans quel ordre : surtout le bord, de bas en haut,
      // étalé sur le défilement tant que le canvas est à l'écran.
      const falling = squares
        .map((square) => ({ square, depth: (square.top + square.size / 2) / edge }))
        .filter(({ depth }) => Math.random() < depth ** 2)
        .map(({ square, depth }) => ({
          square,
          order: -depth + gsap.utils.random(-0.12, 0.12),
        }))
        .sort((a, b) => a.order - b.order)
        .map(({ square }) => square);

      falling.forEach((square, i) => {
        square.at =
          (window.innerHeight + below) *
          (0.04 + (0.9 * i) / Math.max(1, falling.length - 1));

        // La chute : petite impulsion vers le haut puis gravité (Physics2DPlugin
        // calcule l'arc depuis le temps du tween, donc il se rejoue à l'envers).
        const k = unit / square.size;
        const velocity = gsap.utils.random(0.8, 1.2) * (90 + 150 * k);
        const angle = -90 + gsap.utils.random(-30, 30);
        const rise = velocity * Math.sin((angle * Math.PI) / 180);
        const centre = square.top + square.size / 2;
        const drop =
          (edge + below - centre - square.size * 0.71) * gsap.utils.random(0.6, 1);
        const duration =
          (-rise + Math.sqrt(rise * rise + 2 * GRAVITY * drop)) / GRAVITY;
        const spin =
          gsap.utils.random([-1, 1]) * gsap.utils.random(40, 120) * (0.5 + k);

        square.tl = gsap
          .timeline({ paused: true, onUpdate: () => (dirty = true) })
          .to(
            square,
            {
              physics2D: { velocity, angle, gravity: GRAVITY },
              duration,
              ease: "none",
            },
            0,
          )
          .to(square, { rotation: spin, duration, ease: "power1.in" }, 0)
          .to(
            square,
            { opacity: 0, duration: duration * 0.5, ease: "power1.in" },
            duration * 0.5,
          );
      });

      travel = window.scrollY + window.innerHeight - edgeDoc;
      update(false);
      lastTravel = NaN;
    };

    const draw = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Les trous dans la section sombre, calés sur les pixels du canvas,
      // et qui mordent 2 px sur la section claire pour ne pas laisser de filet.
      ctx.fillStyle = paper;
      squares.forEach(({ tl, left, top, size }) => {
        if (!tl?.time()) return;
        const x = Math.round(left * dpr);
        const y = Math.round(top * dpr);
        const bottom = top + size >= edge ? edge + 2 : top + size;
        ctx.fillRect(
          x,
          y,
          Math.round((left + size) * dpr) - x,
          Math.round(bottom * dpr) - y,
        );
      });

      // Les carrés en l'air.
      squares.forEach(
        ({ tl, left, top, size, colour, x, y, rotation, opacity }) => {
          if (!tl?.time() || !opacity) return;
          ctx.setTransform(
            dpr,
            0,
            0,
            dpr,
            (left + size / 2 + x) * dpr,
            (top + size / 2 + y) * dpr,
          );
          ctx.rotate((rotation * Math.PI) / 180);
          ctx.globalAlpha = opacity;
          ctx.fillStyle = colour;
          ctx.fillRect(-size / 2, -size / 2, size, size);
        },
      );
      ctx.globalAlpha = 1;
    };

    const sync = () => {
      frame = 0;
      const topScreen = edgeDoc - window.scrollY - edge;
      const inView =
        topScreen < window.innerHeight && topScreen + edge + below > 0;
      travel = window.scrollY + window.innerHeight - edgeDoc;
      if (!inView || travel === lastTravel) return;
      lastTravel = travel;
      update();
    };

    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(sync);
    };

    const onResize = () => {
      if (resizeFrame) return;
      resizeFrame = window.requestAnimationFrame(() => {
        resizeFrame = 0;
        build();
        schedule();
      });
    };

    const render = () => {
      if (!dirty) {
        return;
      }
      dirty = false;
      draw();
    };

    build();
    gsap.ticker.add(render);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", onResize);
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(onResize)
        : null;
    observer?.observe(document.body);
    document.fonts?.ready.then(onResize).catch(() => undefined);

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", onResize);
      if (frame) window.cancelAnimationFrame(frame);
      if (resizeFrame) window.cancelAnimationFrame(resizeFrame);
      observer?.disconnect();
      gsap.ticker.remove(render);
      squares.forEach((square) => square.tl?.kill());
      canvas.remove();
      host.style.removeProperty("--above");
      host.style.removeProperty("--below");
    };
  }, [fromId, toId]);

  return <div ref={hostRef} aria-hidden="true" className="seam-crumble" />;
}
