import * as THREE from "three";
import type { RecolorPalette } from "../recolor-texture";

/**
 * Tissus et matériaux partagés par les vêtements procéduraux :
 * conversions de couleurs, toile tissée peinte à la volée (carte + relief)
 * et fabriques de matériaux (tissu principal, bord côte, doublure, métal, imprimé).
 */

export type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.replace(/(.)/g, "$1$1") : value;
  const int = Number.parseInt(full, 16);
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
}

export function rgbToHex([r, g, b]: Rgb): string {
  const clamp = (v: number) => Math.min(255, Math.max(0, Math.round(v)));
  return `#${[clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export function mixHex(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex([
    ca[0] + (cb[0] - ca[0]) * t,
    ca[1] + (cb[1] - ca[1]) * t,
    ca[2] + (cb[2] - ca[2]) * t,
  ]);
}

/** Luminance relative (0 → 1) de la teinte médiane : sert à choisir l'encre des imprimés. */
export function paletteLuminance(palette: RecolorPalette): number {
  const [r, g, b] = hexToRgb(palette.mid);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

export interface FabricTextures {
  map: THREE.Texture;
  bump: THREE.Texture;
}

const textureCache = new Map<string, FabricTextures>();

/** Peint une toile tissée (grain + armure) dans les tons de la teinte. */
export function getFabricTextures(palette: RecolorPalette, cacheKey: string): FabricTextures | null {
  if (typeof document === "undefined") {
    return null;
  }
  const key = `${cacheKey}|${palette.shadow}|${palette.mid}|${palette.highlight}`;
  const cached = textureCache.get(key);
  if (cached) {
    return cached;
  }

  const size = 128;
  const mapCanvas = document.createElement("canvas");
  const bumpCanvas = document.createElement("canvas");
  mapCanvas.width = size;
  mapCanvas.height = size;
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const mapContext = mapCanvas.getContext("2d");
  const bumpContext = bumpCanvas.getContext("2d");
  if (!mapContext || !bumpContext) {
    return null;
  }

  const mapImage = mapContext.createImageData(size, size);
  const bumpImage = bumpContext.createImageData(size, size);
  const shadow = hexToRgb(palette.shadow);
  const mid = hexToRgb(palette.mid);
  const highlight = hexToRgb(palette.highlight);

  // Générateur pseudo-aléatoire déterministe : le grain reste stable entre rendus.
  let seed = 0x9e3779b9;
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296 - 0.5;
  };

  const pitch = 1.7;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      // Armure toile : fils de chaîne et de trame qui alternent, bombés au centre.
      const warp = 0.5 + 0.5 * Math.sin((x * Math.PI * 2) / pitch);
      const weft = 0.5 + 0.5 * Math.sin((y * Math.PI * 2) / pitch);
      const over = ((Math.floor(x / pitch) + Math.floor(y / pitch)) & 1) === 0;
      const weave = over ? warp : weft;
      const grain = noise() * 0.5;
      const t = Math.min(1, Math.max(0, 0.5 + (weave - 0.5) * 0.22 + grain * 0.07));

      const rgb = t < 0.5
        ? [
            shadow[0] + (mid[0] - shadow[0]) * t * 2,
            shadow[1] + (mid[1] - shadow[1]) * t * 2,
            shadow[2] + (mid[2] - shadow[2]) * t * 2,
          ]
        : [
            mid[0] + (highlight[0] - mid[0]) * (t - 0.5) * 2,
            mid[1] + (highlight[1] - mid[1]) * (t - 0.5) * 2,
            mid[2] + (highlight[2] - mid[2]) * (t - 0.5) * 2,
          ];

      const index = (y * size + x) * 4;
      mapImage.data[index] = Math.round(rgb[0] ?? 0);
      mapImage.data[index + 1] = Math.round(rgb[1] ?? 0);
      mapImage.data[index + 2] = Math.round(rgb[2] ?? 0);
      mapImage.data[index + 3] = 255;

      const height = Math.max(0, Math.min(255, Math.round(112 + weave * 32 + grain * 22)));
      bumpImage.data[index] = height;
      bumpImage.data[index + 1] = height;
      bumpImage.data[index + 2] = height;
      bumpImage.data[index + 3] = 255;
    }
  }

  mapContext.putImageData(mapImage, 0, 0);
  bumpContext.putImageData(bumpImage, 0, 0);

  const map = new THREE.CanvasTexture(mapCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.colorSpace = THREE.NoColorSpace;
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;

  const textures: FabricTextures = { map, bump };
  textureCache.set(key, textures);
  return textures;
}

/** Teinte du bord côte : mêmes tons que le tissu, plus sombres et plus mats. */
export function ribPaletteOf(palette: RecolorPalette): RecolorPalette {
  return {
    shadow: mixHex(palette.shadow, "#000000", 0.25),
    mid: mixHex(palette.shadow, palette.mid, 0.62),
    highlight: mixHex(palette.mid, palette.highlight, 0.4),
  };
}

export function createFabricMaterial(
  palette: RecolorPalette,
  paletteKey: string,
  overrides: Partial<THREE.MeshPhysicalMaterialParameters> = {},
): THREE.MeshPhysicalMaterial {
  const textures = getFabricTextures(palette, paletteKey);
  return new THREE.MeshPhysicalMaterial({
    map: textures?.map ?? null,
    bumpMap: textures?.bump ?? null,
    bumpScale: 0.12,
    color: textures ? 0xffffff : new THREE.Color(palette.mid),
    roughness: 0.56,
    metalness: 0,
    sheen: 0.35,
    sheenColor: new THREE.Color(mixHex(palette.highlight, "#ffffff", 0.2)),
    sheenRoughness: 0.6,
    clearcoat: 0.04,
    clearcoatRoughness: 0.8,
    envMapIntensity: 0.75,
    ...overrides,
  });
}

export function createRibMaterial(
  palette: RecolorPalette,
  paletteKey: string,
  overrides: Partial<THREE.MeshStandardMaterialParameters> = {},
): THREE.MeshStandardMaterial {
  const ribPalette = ribPaletteOf(palette);
  const textures = getFabricTextures(ribPalette, `${paletteKey}:rib`);
  return new THREE.MeshStandardMaterial({
    map: textures?.map ?? null,
    bumpMap: textures?.bump ?? null,
    bumpScale: 0.3,
    color: textures ? 0xffffff : new THREE.Color(ribPalette.mid),
    roughness: 0.94,
    metalness: 0,
    envMapIntensity: 0.5,
    ...overrides,
  });
}

export function createLiningMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: "#0b0c0f",
    roughness: 0.95,
    metalness: 0,
    side: THREE.DoubleSide,
    envMapIntensity: 0.25,
  });
}

export function createMetalMaterial(color = "#d7d9dd", roughness = 0.32): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.85,
    envMapIntensity: 1.1,
  });
}

/** Imprimé sérigraphié : texture canvas transparente posée à la surface du tissu. */
export function createPrintMaterial(texture: THREE.Texture | null, color = "#ffffff"): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: texture,
    color: texture ? 0xffffff : new THREE.Color(color),
    roughness: 0.86,
    metalness: 0,
    transparent: texture !== null,
    alphaTest: texture ? 0.06 : 0,
    depthWrite: texture === null,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    envMapIntensity: 0.35,
  });
}
