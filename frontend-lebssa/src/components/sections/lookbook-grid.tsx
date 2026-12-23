"use client";

/*
 * Effet « Out of the Depth Grid » : photos du lookbook qui sortent de la profondeur
 * et se posent à leur place au milieu de l'écran.
 * Adapté de la variante 09 de https://github.com/codrops/ScrollAnimationsGrid
 * (Codrops — Manoela Ilic, Pedro Botelho, licence MIT ; voir LICENSE.ScrollAnimationsGrid.md).
 * GSAP + ScrollTrigger, licence gratuite GSAP « Standard No Charge ».
 * Écarts avec la démo : pas de Lenis, pas d'attente de chargement, images next/image,
 * grille immobile sous 768 px et en mouvement réduit.
 */

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import { useEffect, useRef } from "react";

const PERSPECTIVE = 1000;

export interface LookbookGridProps {
  plates: string[];
  alts: string[];
  captions: string[];
}

export function LookbookGrid({ plates, alts, captions }: LookbookGridProps) {
  const gridRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) {
      return;
    }
    gsap.registerPlugin(ScrollTrigger);

    const mm = gsap.matchMedia();
    mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      const stacks = gsap.utils.toArray<HTMLElement>(grid.querySelectorAll(".depth-stack"));
      grid.classList.add("depth-on");
      gsap.set(grid, { perspective: PERSPECTIVE });

      let gridTop = grid.getBoundingClientRect().top + window.scrollY;
      const setOrigin = () => {
        gsap.set(grid, {
          perspectiveOrigin: `50% ${window.innerHeight / 2 + window.scrollY - gridTop}px`,
        });
      };
      const measure = () => {
        gridTop = grid.getBoundingClientRect().top + window.scrollY;
        setOrigin();
      };
      setOrigin();
      ScrollTrigger.addEventListener("refresh", measure);
      window.addEventListener("resize", measure);

      stacks.forEach((stack) => {
        const item = stack.closest("li");
        if (!item) {
          return;
        }
        const zFar = gsap.utils.random(-9000, -6000);
        const setZ = gsap.quickSetter(stack, "z", "px");
        const setOpacity = gsap.quickSetter(stack, "opacity");
        // d : distance du milieu de l'écran, en hauteurs d'écran. À 1,5 la photo est
        // cachée et loin derrière ; à 0 elle est à sa place, entière et opaque.
        const render = (d: number) => {
          const t = d / 1.5;
          setZ(zFar * t * t);
          setOpacity(1 - t * t);
        };
        render(1.5);
        const trigger = ScrollTrigger.create({
          trigger: item,
          start: "center bottom+=100%",
          end: "center center",
          onUpdate: (self) => {
            render(1.5 * (1 - self.progress));
            setOrigin();
          },
        });
        render(1.5 * (1 - trigger.progress));
      });

      return () => {
        ScrollTrigger.removeEventListener("refresh", measure);
        window.removeEventListener("resize", measure);
        grid.classList.remove("depth-on");
        gsap.set(stacks, { clearProps: "transform,opacity" });
        gsap.set(grid, { clearProps: "perspective,perspectiveOrigin" });
      };
    });
    return () => mm.revert();
  }, []);

  return (
    <ul
      ref={gridRef}
      className="lookbook-depth mx-auto mt-12 grid max-w-6xl grid-cols-2 gap-4 lg:mt-16 lg:grid-cols-4 lg:gap-6"
    >
      {plates.map((plate, index) => (
        <li key={plate} className={index % 2 === 1 ? "lg:mt-16" : undefined}>
          <figure className="depth-stack group">
            <div className="depth-frame relative aspect-[4/5] overflow-hidden bg-paper-deep">
              <Image
                src={plate}
                alt={alts[index] ?? ""}
                fill
                sizes="(min-width: 1024px) 24vw, 50vw"
                className="object-cover transition-transform duration-700 ease-[var(--ease-out-quart)] group-hover:scale-[1.03]"
              />
            </div>
            <figcaption className="label-micro mt-3 text-ink-muted">
              {captions[index] ?? ""}
            </figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}
