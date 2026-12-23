"use client";

import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { STREET_GARMENTS, type StreetGarmentKey } from "./procedural/registry";
import type { RecolorPalette } from "./recolor-texture";

export interface ProceduralGarmentProps {
  model: StreetGarmentKey;
  /** `null` = teinte d'origine de la pièce. */
  palette?: RecolorPalette | null;
  paletteKey?: string;
  position?: [number, number, number];
  scale?: number;
  rotation?: [number, number, number];
}

/**
 * Rendu générique d'une pièce streetwear procédurale (hoodie, tee, short, casquette) :
 * géométries partagées et mises en cache, matériaux reconstruits par teinte.
 */
export function ProceduralGarment({
  model,
  palette = null,
  paletteKey = "original",
  position,
  scale,
  rotation,
}: ProceduralGarmentProps) {
  const def = STREET_GARMENTS[model];
  const geometries = useMemo(() => def.build(), [def]);
  const activePalette = palette ?? def.defaultPalette;

  const materials = useMemo<Record<string, THREE.Material>>(
    () => def.materials(activePalette, paletteKey),
    [def, activePalette, paletteKey],
  );

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((material) => material.dispose());
    };
  }, [materials]);

  return (
    <group position={position} scale={scale} rotation={rotation}>
      {Object.entries(geometries).map(([part, list]) =>
        list.map((geometry, index) => (
          <mesh key={`${part}-${index}`} geometry={geometry} material={materials[part]} />
        )),
      )}
    </group>
  );
}
