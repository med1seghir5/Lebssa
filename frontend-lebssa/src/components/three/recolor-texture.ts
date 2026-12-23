import * as THREE from "three";

/**
 * Teinte un modèle PBR à la volée : la carte de couleur d'origine est relue,
 * sa luminance est normalisée puis projetée sur un dégradé ombre → médiane → lumière.
 * Les détails de couture, plis et reflets de la texture sont conservés.
 */
export interface RecolorPalette {
  shadow: string;
  mid: string;
  highlight: string;
}

type Rgb = [number, number, number];

function hexToRgb(hex: string): Rgb {
  const value = hex.replace("#", "");
  const int = Number.parseInt(value.length === 3 ? value.replace(/(.)/g, "$1$1") : value, 16);
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function percentile(histogram: Uint32Array, total: number, ratio: number): number {
  const target = total * ratio;
  let seen = 0;
  for (let i = 0; i < histogram.length; i += 1) {
    seen += histogram[i] ?? 0;
    if (seen >= target) {
      return i;
    }
  }
  return histogram.length - 1;
}

const cache = new Map<string, THREE.Texture>();

export function getRecoloredTexture(
  source: THREE.Texture,
  cacheKey: string,
  palette: RecolorPalette,
): THREE.Texture {
  const cached = cache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const image = source.image as { width?: number; height?: number } | undefined;
  if (typeof document === "undefined" || !image?.width || !image?.height) {
    return source;
  }

  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;

  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    return source;
  }

  context.drawImage(image as CanvasImageSource, 0, 0);
  const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
  const pixels = imageData.data;

  // 1) Histogramme de luminance (échantillonné) → bornes 3 % / 97 %.
  const histogram = new Uint32Array(256);
  let samples = 0;
  for (let i = 0; i < pixels.length; i += 4 * 11) {
    const r = pixels[i] ?? 0;
    const g = pixels[i + 1] ?? 0;
    const b = pixels[i + 2] ?? 0;
    const lum = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
    histogram[lum] = (histogram[lum] ?? 0) + 1;
    samples += 1;
  }
  const low = percentile(histogram, samples, 0.03);
  const high = Math.max(low + 1, percentile(histogram, samples, 0.97));
  const span = high - low;

  // 2) Projection de chaque pixel sur le dégradé de la teinte cible.
  const shadow = hexToRgb(palette.shadow);
  const mid = hexToRgb(palette.mid);
  const highlight = hexToRgb(palette.highlight);

  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i] ?? 0;
    const g = pixels[i + 1] ?? 0;
    const b = pixels[i + 2] ?? 0;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

    let t = (lum - low) / span;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    // Légère courbe en S pour garder du contraste dans les plis.
    t = t * t * (3 - 2 * t) * 0.3 + t * 0.7;

    const [nr, ng, nb] = t < 0.5 ? mix(shadow, mid, t * 2) : mix(mid, highlight, (t - 0.5) * 2);
    pixels[i] = nr;
    pixels[i + 1] = ng;
    pixels[i + 2] = nb;
  }

  context.putImageData(imageData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.name = `${source.name || "map"}:${cacheKey}`;
  texture.colorSpace = source.colorSpace;
  texture.flipY = source.flipY;
  texture.wrapS = source.wrapS;
  texture.wrapT = source.wrapT;
  texture.anisotropy = source.anisotropy;
  texture.needsUpdate = true;

  cache.set(cacheKey, texture);
  return texture;
}
