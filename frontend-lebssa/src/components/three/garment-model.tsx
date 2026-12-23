"use client";

import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  GARMENT_MODELS,
  PROCEDURAL_MODELS,
  type GarmentModelKey,
  type GlbGarmentModelKey,
} from "./model-config";
import { PufferJacket } from "./puffer-jacket";
import { ProceduralGarment } from "./procedural-garment";
import { isStreetGarmentKey } from "./procedural/registry";
import { getRecoloredTexture, type RecolorPalette } from "./recolor-texture";

export interface GarmentModelProps {
  model: GarmentModelKey;
  /** Identifiant de cache de la teinte (doit être stable et unique par palette). */
  paletteKey?: string;
  /** `null` = rendu d'origine du modèle. */
  palette?: RecolorPalette | null;
  position?: [number, number, number];
  scale?: number;
  rotation?: [number, number, number];
}

/**
 * Charge un vêtement GLB (mis en cache par drei), clone le matériau puis applique
 * la teinte demandée à la carte de couleur. Le maillage n'est jamais modifié.
 */
function GlbGarmentModel({
  model,
  paletteKey = "original",
  palette = null,
  position,
  scale,
  rotation,
}: GarmentModelProps & { model: GlbGarmentModelKey }) {
  const config = GARMENT_MODELS[model];
  const { scene } = useGLTF(config.url);

  const object = useMemo(() => {
    const clone = scene.clone(true);

    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) {
        return;
      }

      const source = (Array.isArray(node.material) ? node.material[0] : node.material) as
        | THREE.MeshStandardMaterial
        | undefined;
      if (!source) {
        return;
      }

      const material = source.clone();
      if (palette && source.map) {
        material.map = getRecoloredTexture(source.map, `${model}:${paletteKey}`, palette);
      }
      material.envMapIntensity = 0.85;
      material.needsUpdate = true;
      node.material = material;
    });

    return clone;
  }, [scene, model, palette, paletteKey]);

  // Libère les matériaux clonés au démontage (les textures teintées restent en cache).
  useEffect(() => {
    return () => {
      object.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          const materials = Array.isArray(node.material) ? node.material : [node.material];
          materials.forEach((material) => material.dispose());
        }
      });
    };
  }, [object]);

  const [px, py, pz] = position ?? config.position;

  return (
    <group position={[px, py, pz]} scale={scale ?? config.scale} rotation={rotation ?? config.rotation}>
      <primitive object={object} />
    </group>
  );
}

/**
 * Point d'entrée unique des scènes 3D :
 * `puffer` → `PufferJacket`, `hoodie`/`tshirt`/`shorts`/`cap` → `ProceduralGarment`,
 * `jacket`/`sneaker` → GLB de `public/models/`.
 */
export function GarmentModel({ model, ...props }: GarmentModelProps) {
  if (model === "puffer") {
    const placement = PROCEDURAL_MODELS.puffer;
    return (
      <PufferJacket
        palette={props.palette ?? null}
        paletteKey={props.paletteKey ?? "original"}
        position={props.position ?? placement.position}
        scale={props.scale ?? placement.scale}
        rotation={props.rotation ?? placement.rotation}
      />
    );
  }

  if (isStreetGarmentKey(model)) {
    const placement = PROCEDURAL_MODELS[model];
    return (
      <ProceduralGarment
        model={model}
        palette={props.palette ?? null}
        paletteKey={props.paletteKey ?? "original"}
        position={props.position ?? placement.position}
        scale={props.scale ?? placement.scale}
        rotation={props.rotation ?? placement.rotation}
      />
    );
  }

  return <GlbGarmentModel model={model} {...props} />;
}
