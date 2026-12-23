import type * as THREE from "three";
import type { RecolorPalette } from "../recolor-texture";

/** Géométries d'un vêtement procédural, réparties par clé de matériau. */
export type GarmentGeometryMap = Record<string, THREE.BufferGeometry[]>;
export type GarmentMaterialMap = Record<string, THREE.Material>;

export interface ProceduralGarmentDef {
  /** Teinte affichée quand aucune palette n'est demandée (`palette = null`). */
  defaultPalette: RecolorPalette;
  /** Géométrie mise en cache au niveau module (aucune dépendance DOM). */
  build: () => GarmentGeometryMap;
  materials: (palette: RecolorPalette, paletteKey: string) => GarmentMaterialMap;
}
