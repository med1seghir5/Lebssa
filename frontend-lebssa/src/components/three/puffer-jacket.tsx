"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { buildPufferJacketGeometry, type PufferGeometrySet } from "./puffer-geometry";
import { createFabricMaterial, createRibMaterial, mixHex } from "./procedural/fabric";
import type { RecolorPalette } from "./recolor-texture";

/**
 * Doudoune matelassée procédurale (modèle `puffer`) : bleu marine, capuche,
 * fermeture zippée, poches, bandes côtelées, cordons et écusson de manche.
 * Aucun GLB ni texture externe : la géométrie est générée par `puffer-geometry.ts`
 * et le tissu (trame + grain) est peint à la volée selon la teinte demandée.
 */

/** Teinte d'origine de la doudoune (bleu marine de référence). */
export const PUFFER_NAVY: RecolorPalette = {
  shadow: "#060b19",
  mid: "#15233f",
  highlight: "#2c4070",
};

let geometryCache: PufferGeometrySet | null = null;

function getGeometries(): PufferGeometrySet {
  geometryCache ??= buildPufferJacketGeometry();
  return geometryCache;
}

const PARTS: Array<keyof PufferGeometrySet> = [
  "fabric",
  "rib",
  "lining",
  "zip",
  "cord",
  "aglet",
  "patchWhite",
  "patchRed",
];

export interface PufferJacketProps {
  /** `null` = teinte bleu marine d'origine. */
  palette?: RecolorPalette | null;
  paletteKey?: string;
  position?: [number, number, number];
  scale?: number;
  rotation?: [number, number, number];
}

export function PufferJacket({
  palette = null,
  paletteKey = "original",
  position,
  scale,
  rotation,
}: PufferJacketProps) {
  const geometries = useMemo(() => getGeometries(), []);
  const activePalette = palette ?? PUFFER_NAVY;

  const materials = useMemo<Record<keyof PufferGeometrySet, THREE.Material>>(() => {
    const fabric = createFabricMaterial(activePalette, paletteKey);
    const rib = createRibMaterial(activePalette, paletteKey);

    const lining = new THREE.MeshStandardMaterial({
      color: "#05070d",
      roughness: 0.95,
      metalness: 0,
      side: THREE.DoubleSide,
      envMapIntensity: 0.25,
    });

    const zip = new THREE.MeshStandardMaterial({
      color: "#20232b",
      roughness: 0.42,
      metalness: 0.65,
      envMapIntensity: 1.1,
    });

    const cord = new THREE.MeshStandardMaterial({
      color: mixHex(activePalette.mid, "#000000", 0.45),
      roughness: 0.85,
      metalness: 0,
    });

    const aglet = new THREE.MeshStandardMaterial({
      color: "#b47a35",
      roughness: 0.4,
      metalness: 0.7,
      envMapIntensity: 1.1,
    });

    const patchWhite = new THREE.MeshStandardMaterial({
      color: "#efece3",
      roughness: 0.55,
      metalness: 0,
    });

    const patchRed = new THREE.MeshStandardMaterial({
      color: "#cf2c1e",
      roughness: 0.5,
      metalness: 0,
    });

    return { fabric, rib, lining, zip, cord, aglet, patchWhite, patchRed };
  }, [activePalette, paletteKey]);

  // Libère uniquement les matériaux : géométries et textures restent en cache.
  useEffect(() => {
    return () => {
      Object.values(materials).forEach((material) => material.dispose());
    };
  }, [materials]);

  return (
    <group position={position} scale={scale} rotation={rotation}>
      {PARTS.map((part) =>
        geometries[part].map((geometry, index) => (
          <mesh key={`${part}-${index}`} geometry={geometry} material={materials[part]} />
        )),
      )}
    </group>
  );
}
