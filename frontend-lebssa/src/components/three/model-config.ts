import type { RecolorPalette } from "./recolor-texture";

/**
 * Registre des vêtements 3D :
 * - `jacket`, `sneaker` : modèles GLB CC0 Grab3D (`public/models/CREDITS.md`) ;
 * - `puffer` : doudoune matelassée bleu marine générée par code (`puffer-geometry.ts`) ;
 * - `hoodie`, `tshirt`, `shorts`, `cap` : pièces streetwear procédurales (`procedural/`),
 *   inspirées des silhouettes du concept Hellstar avec nos propres imprimés Lebssa.
 * Les vêtements sont à l'échelle « vitrine » (~2× le réel), base à y = 0.
 */
export type GlbGarmentModelKey = "jacket" | "sneaker";
export type ProceduralGarmentModelKey = "puffer" | "hoodie" | "tshirt" | "shorts" | "cap";
export type GarmentModelKey = GlbGarmentModelKey | ProceduralGarmentModelKey;

export interface GarmentModelPlacement {
  /** Position du groupe pour centrer le vêtement sur l'origine. */
  position: [number, number, number];
  scale: number;
  rotation?: [number, number, number];
}

export interface GarmentModelConfig extends GarmentModelPlacement {
  url: string;
}

export const GARMENT_MODELS: Record<GlbGarmentModelKey, GarmentModelConfig> = {
  // Veste en jean 137 cm de haut.
  jacket: { url: "/models/jacket.glb", position: [0, -0.685, 0], scale: 1 },
  // Paire de baskets miniature (~30 cm) agrandie et recentrée.
  sneaker: { url: "/models/sneaker.glb", position: [-0.357, -0.273, -0.063], scale: 4.2 },
};

/** Vêtements procéduraux (aucun GLB) : placement dérivé de leur hauteur réelle. */
export const PROCEDURAL_MODELS: Record<ProceduralGarmentModelKey, GarmentModelPlacement> = {
  // Doudoune 137 cm de haut, pied à y = 0 → recentrée sur l'origine.
  puffer: { position: [0, -0.685, 0], scale: 1 },
  // Hoodie oversize 151 cm de haut.
  hoodie: { position: [0, -0.75, 0], scale: 1 },
  // T-shirt boxy 108 cm de haut.
  tshirt: { position: [0, -0.545, 0], scale: 1 },
  // Short 86 cm de haut.
  shorts: { position: [0, -0.43, 0], scale: 1 },
  // Casquette ~28 cm de haut (couronne + visière).
  cap: { position: [0, -0.14, 0], scale: 1 },
};

/** Teinte écru du hoodie du hero, lisible sur le fond encre. */
export const HERO_ECRU: RecolorPalette = {
  shadow: "#5f594e",
  mid: "#bdb4a3",
  highlight: "#efe9dc",
};

/** Cadrage de la visionneuse produit et hauteur du plan d'ombre par vêtement. */
export const VIEWER_FRAMING: Record<GarmentModelKey, { cameraZ: number; cameraY: number; shadowY: number }> = {
  hoodie: { cameraZ: 5.8, cameraY: -0.06, shadowY: -1.42 },
  jacket: { cameraZ: 5.8, cameraY: -0.06, shadowY: -1.25 },
  // Même gabarit que la veste en jean : la doudoune est centrée sur l'origine.
  puffer: { cameraZ: 5.8, cameraY: -0.06, shadowY: -1.25 },
  tshirt: { cameraZ: 5.0, cameraY: -0.05, shadowY: -1.05 },
  shorts: { cameraZ: 4.1, cameraY: -0.03, shadowY: -0.95 },
  cap: { cameraZ: 2.1, cameraY: -0.02, shadowY: -0.46 },
  sneaker: { cameraZ: 5.1, cameraY: 0.04, shadowY: -0.34 },
};

export type ShowcaseColorwayKey = "indigo" | "ecru" | "noir";

export const SHOWCASE_COLORWAYS: Record<ShowcaseColorwayKey, RecolorPalette | null> = {
  // Indigo = teinte d'origine du modèle (bleu marine de la doudoune, noir du hoodie…).
  indigo: null,
  ecru: { shadow: "#6a655c", mid: "#c3bcae", highlight: "#f0ece2" },
  noir: { shadow: "#040405", mid: "#1b1b1f", highlight: "#4b4b54" },
};
