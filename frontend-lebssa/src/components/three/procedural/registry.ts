import type { ProceduralGarmentDef } from "./types";
import { hoodieGarment } from "./hoodie";
import { teeGarment } from "./tee";
import { shortsGarment } from "./shorts";
import { capGarment } from "./cap";

/** Pièces streetwear procédurales (style concept Hellstar, visuels Lebssa). */
export const STREET_GARMENTS = {
  hoodie: hoodieGarment,
  tshirt: teeGarment,
  shorts: shortsGarment,
  cap: capGarment,
} satisfies Record<string, ProceduralGarmentDef>;

export type StreetGarmentKey = keyof typeof STREET_GARMENTS;

export function isStreetGarmentKey(key: string): key is StreetGarmentKey {
  return key in STREET_GARMENTS;
}
