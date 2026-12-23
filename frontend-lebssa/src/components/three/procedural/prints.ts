import * as THREE from "three";
import type { RecolorPalette } from "../recolor-texture";
import { paletteLuminance } from "./fabric";

/**
 * Imprimés sérigraphiés maison des pièces streetwear (hoodie, tee, short, casquette) :
 * visuels Lebssa originaux (mot-symbole, étoile à quatre branches, libellés mono)
 * peints dans un canvas puis appliqués en décalque sur le tissu.
 * Aucun logo ni visuel tiers n'est repris.
 */

export type PrintKey = "hoodieFront" | "teeFront" | "shortsBadge" | "shortsWord" | "capFront";

export interface PrintInk {
  /** Encre principale (contraste avec le tissu). */
  ink: string;
  /** Accent signal de la marque. */
  accent: string;
}

export function printInkFor(palette: RecolorPalette): PrintInk {
  const light = paletteLuminance(palette) > 0.45;
  return light
    ? { ink: "#1b1b1d", accent: "#b85f38" }
    : { ink: "#f1eee7", accent: "#cf7a52" };
}

const TAU = Math.PI * 2;

function displayFont(): string {
  if (typeof document === "undefined") {
    return '"Arial Black", Impact, sans-serif';
  }
  const value = getComputedStyle(document.documentElement).getPropertyValue("--font-mona").trim();
  return value ? `${value}, sans-serif` : '"Arial Black", Impact, sans-serif';
}

function monoFont(): string {
  if (typeof document === "undefined") {
    return "sans-serif";
  }
  const value = getComputedStyle(document.documentElement).getPropertyValue("--font-mona").trim();
  return value ? `${value}, sans-serif` : "sans-serif";
}

interface FontSpec {
  family: string;
  weight: number;
  size: number;
  /** Interlettrage en em. */
  tracking: number;
  color: string;
}

function trackedWidth(ctx: CanvasRenderingContext2D, text: string, spec: FontSpec): number {
  ctx.font = `${spec.weight} ${spec.size}px ${spec.family}`;
  const track = spec.tracking * spec.size;
  const chars = Array.from(text);
  let width = Math.max(0, chars.length - 1) * track;
  for (const ch of chars) {
    width += ctx.measureText(ch).width;
  }
  return width;
}

/** Texte centré avec interlettrage maîtrisé ; retourne la largeur finale. */
function drawTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  baseline: number,
  spec: FontSpec,
): number {
  ctx.font = `${spec.weight} ${spec.size}px ${spec.family}`;
  ctx.fillStyle = spec.color;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const track = spec.tracking * spec.size;
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + Math.max(0, chars.length - 1) * track;
  let x = cx - total / 2;
  chars.forEach((ch, index) => {
    ctx.fillText(ch, x, baseline);
    x += (widths[index] ?? 0) + track;
  });
  return total;
}

/** Mot-symbole calé sur une largeur cible (taille calculée, interlettrage en em). */
function drawFit(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  baseline: number,
  maxWidth: number,
  family: string,
  weight: number,
  tracking: number,
  color: string,
): void {
  const probe: FontSpec = { family, weight, size: 100, tracking, color };
  const base = trackedWidth(ctx, text, probe);
  const size = base > 0 ? (100 * maxWidth) / base : 100;
  drawTracked(ctx, text, cx, baseline, { family, weight, size, tracking, color });
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, outer: number, inner: number, color: string): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/** Texte courbé sur un arc (bas d'écusson) : lecture de gauche à droite. */
function drawArcText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  from: number,
  to: number,
  spec: FontSpec,
): void {
  ctx.font = `${spec.weight} ${spec.size}px ${spec.family}`;
  ctx.fillStyle = spec.color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const chars = Array.from(text);
  chars.forEach((ch, index) => {
    const t = chars.length === 1 ? 0.5 : index / (chars.length - 1);
    const angle = from + (to - from) * t;
    ctx.save();
    ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.rotate(angle - Math.PI / 2);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  });
}

function drawRule(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
}

function drawLabelWithRules(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  size: number,
  color: string,
  mono: string,
  margin: number,
  width: number,
): void {
  const spec: FontSpec = { family: mono, weight: 500, size, tracking: 0.32, color };
  const textWidth = drawTracked(ctx, text, cx, y, spec);
  const gap = size * 1.1;
  const half = textWidth / 2 + gap;
  drawRule(ctx, margin, cx - half, y - size * 0.32, color, Math.max(1.5, size * 0.07));
  drawRule(ctx, cx + half, width - margin, y - size * 0.32, color, Math.max(1.5, size * 0.07));
}

function drawBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  ink: PrintInk,
  mono: string,
): void {
  const display = displayFont();
  ctx.strokeStyle = ink.ink;
  ctx.lineWidth = radius * 0.06;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.94, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = radius * 0.022;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.82, 0, TAU);
  ctx.stroke();

  drawStar(ctx, cx, cy - radius * 0.34, radius * 0.27, radius * 0.08, ink.accent);
  drawFit(ctx, "LEBSSA", cx, cy + radius * 0.24, radius * 1.1, display, 900, -0.03, ink.ink);
  drawArcText(ctx, "VESTIAIRE URBAIN", cx, cy, radius * 0.7, Math.PI * 0.74, Math.PI * 0.26, {
    family: mono,
    weight: 500,
    size: radius * 0.13,
    tracking: 0,
    color: ink.ink,
  });
}

/* ------------------------------------------------------------------ */
/* Composition des visuels                                             */
/* ------------------------------------------------------------------ */

function drawHoodieFront(ctx: CanvasRenderingContext2D, width: number, height: number, ink: PrintInk): void {
  const display = displayFont();
  const mono = monoFont();
  const cx = width / 2;

  drawLabelWithRules(ctx, "VESTIAIRE URBAIN — EST. 2026", cx, height * 0.085, width * 0.024, ink.ink, mono, width * 0.05, width);

  // Étoile signal encadrée de deux petites étoiles.
  drawStar(ctx, cx, height * 0.2, width * 0.085, width * 0.024, ink.accent);
  drawStar(ctx, cx - width * 0.17, height * 0.2, width * 0.03, width * 0.009, ink.ink);
  drawStar(ctx, cx + width * 0.17, height * 0.2, width * 0.03, width * 0.009, ink.ink);

  // Mot-symbole géant, écho décalé dans la couleur signal.
  drawFit(ctx, "LEBSSA", cx + width * 0.012, height * 0.53 + width * 0.012, width * 0.84, display, 900, -0.035, ink.accent);
  drawFit(ctx, "LEBSSA", cx, height * 0.53, width * 0.84, display, 900, -0.035, ink.ink);

  drawTracked(ctx, "URBAN WARDROBE", cx, height * 0.615, {
    family: mono,
    weight: 500,
    size: width * 0.036,
    tracking: 0.42,
    color: ink.ink,
  });

  drawRule(ctx, width * 0.16, cx - width * 0.045, height * 0.685, ink.ink, width * 0.004);
  drawRule(ctx, cx + width * 0.045, width * 0.84, height * 0.685, ink.ink, width * 0.004);
  drawStar(ctx, cx, height * 0.685, width * 0.024, width * 0.007, ink.accent);

  drawTracked(ctx, "PIÈCE 01 — COUPE OVERSIZE", cx, height * 0.765, {
    family: mono,
    weight: 500,
    size: width * 0.025,
    tracking: 0.28,
    color: ink.ink,
  });

  drawStar(ctx, cx - width * 0.06, height * 0.845, width * 0.015, width * 0.005, ink.ink);
  drawStar(ctx, cx, height * 0.845, width * 0.022, width * 0.007, ink.accent);
  drawStar(ctx, cx + width * 0.06, height * 0.845, width * 0.015, width * 0.005, ink.ink);
}

function drawTeeFront(ctx: CanvasRenderingContext2D, width: number, height: number, ink: PrintInk): void {
  const display = displayFont();
  const mono = monoFont();
  const cx = width / 2;

  drawLabelWithRules(ctx, "LEBSSA® — VESTIAIRE URBAIN", cx, height * 0.085, width * 0.028, ink.ink, mono, width * 0.07, width);

  drawStar(ctx, cx, height * 0.24, width * 0.155, width * 0.042, ink.accent);
  drawStar(ctx, cx - width * 0.25, height * 0.24, width * 0.036, width * 0.011, ink.ink);
  drawStar(ctx, cx + width * 0.25, height * 0.24, width * 0.036, width * 0.011, ink.ink);

  drawFit(ctx, "LEBSSA", cx + width * 0.01, height * 0.49 + width * 0.01, width * 0.86, display, 900, -0.035, ink.accent);
  drawFit(ctx, "LEBSSA", cx, height * 0.49, width * 0.86, display, 900, -0.035, ink.ink);

  drawTracked(ctx, "URBAN WARDROBE — SS/26", cx, height * 0.565, {
    family: mono,
    weight: 500,
    size: width * 0.03,
    tracking: 0.36,
    color: ink.ink,
  });

  drawRule(ctx, width * 0.2, cx - width * 0.05, height * 0.615, ink.ink, width * 0.005);
  drawRule(ctx, cx + width * 0.05, width * 0.8, height * 0.615, ink.ink, width * 0.005);
  drawStar(ctx, cx, height * 0.615, width * 0.026, width * 0.008, ink.accent);

  // Cartouche encadré : coupe + numéro de pièce.
  const boxW = width * 0.46;
  const boxH = height * 0.09;
  const boxX = cx - boxW / 2;
  const boxY = height * 0.69;
  ctx.strokeStyle = ink.ink;
  ctx.lineWidth = width * 0.005;
  ctx.strokeRect(boxX, boxY, boxW, boxH);
  drawTracked(ctx, "COUPE BOXY", cx, boxY + boxH * 0.42, {
    family: mono,
    weight: 600,
    size: width * 0.032,
    tracking: 0.3,
    color: ink.ink,
  });
  drawTracked(ctx, "PIÈCE 02", cx, boxY + boxH * 0.8, {
    family: mono,
    weight: 500,
    size: width * 0.026,
    tracking: 0.3,
    color: ink.ink,
  });

  drawLabelWithRules(ctx, "EST. 2026", cx, height * 0.88, width * 0.026, ink.ink, mono, width * 0.24, width * 0.76);
}

function drawShortsBadge(ctx: CanvasRenderingContext2D, width: number, height: number, ink: PrintInk): void {
  const mono = monoFont();
  drawBadge(ctx, width / 2, height / 2, Math.min(width, height) * 0.46, ink, mono);
}

function drawShortsWord(ctx: CanvasRenderingContext2D, width: number, height: number, ink: PrintInk): void {
  const display = displayFont();
  const mono = monoFont();
  const cx = width / 2;

  drawLabelWithRules(ctx, "VESTIAIRE URBAIN", cx, height * 0.12, width * 0.035, ink.ink, mono, width * 0.05, width);

  drawFit(ctx, "LEBSSA", cx + width * 0.012, height * 0.5 + width * 0.012, width * 0.88, display, 900, -0.035, ink.accent);
  drawFit(ctx, "LEBSSA", cx, height * 0.5, width * 0.88, display, 900, -0.035, ink.ink);

  drawStar(ctx, cx, height * 0.62, width * 0.075, width * 0.02, ink.accent);

  drawTracked(ctx, "URBAN WARDROBE", cx, height * 0.8, {
    family: mono,
    weight: 500,
    size: width * 0.042,
    tracking: 0.4,
    color: ink.ink,
  });
}

function drawCapFront(ctx: CanvasRenderingContext2D, width: number, height: number, ink: PrintInk): void {
  const mono = monoFont();
  drawBadge(ctx, width / 2, height / 2, Math.min(width, height) * 0.45, ink, mono);
}

interface PrintSpec {
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number, ink: PrintInk) => void;
}

const PRINT_SPECS: Record<PrintKey, PrintSpec> = {
  hoodieFront: { width: 960, height: 1024, draw: drawHoodieFront },
  teeFront: { width: 768, height: 1024, draw: drawTeeFront },
  shortsBadge: { width: 640, height: 640, draw: drawShortsBadge },
  shortsWord: { width: 640, height: 800, draw: drawShortsWord },
  capFront: { width: 512, height: 400, draw: drawCapFront },
};

const printCache = new Map<string, THREE.Texture>();

/** Texture d'imprimé (canvas transparent) mise en cache par visuel et par encre. */
export function getPrintTexture(kind: PrintKey, ink: PrintInk): THREE.Texture | null {
  if (typeof document === "undefined") {
    return null;
  }
  const key = `${kind}|${ink.ink}|${ink.accent}`;
  const cached = printCache.get(key);
  if (cached) {
    return cached;
  }

  const spec = PRINT_SPECS[kind];
  const canvas = document.createElement("canvas");
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }

  const paint = () => {
    ctx.clearRect(0, 0, spec.width, spec.height);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    spec.draw(ctx, spec.width, spec.height, ink);
  };
  paint();

  const texture = new THREE.CanvasTexture(canvas);
  texture.name = `print:${key}`;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  printCache.set(key, texture);

  // Les polices web peuvent arriver après le premier rendu : on redessine une fois prêtes.
  if (document.fonts?.ready) {
    void document.fonts.ready.then(() => {
      if (printCache.get(key) !== texture) {
        return;
      }
      paint();
      texture.needsUpdate = true;
    });
  }

  return texture;
}
