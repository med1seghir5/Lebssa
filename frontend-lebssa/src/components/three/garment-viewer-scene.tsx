"use client";

import { ContactShadows } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { GarmentModel } from "./garment-model";
import { VIEWER_FRAMING, type GarmentModelKey } from "./model-config";
import type { RecolorPalette } from "./recolor-texture";
import { StudioLighting } from "./studio-lighting";
import { useDragRotate, type DragRotateState } from "./use-drag-rotate";

/** Recadre la caméra selon le vêtement affiché (les baskets sont bien plus petites). */
function CameraRig({ model }: { model: GarmentModelKey }) {
  const camera = useThree((state) => state.camera);
  const framing = VIEWER_FRAMING[model];

  useEffect(() => {
    camera.position.set(0, framing.cameraY, framing.cameraZ);
    camera.updateProjectionMatrix();
  }, [camera, framing.cameraY, framing.cameraZ]);

  return null;
}

export interface GarmentViewerSceneProps {
  model: GarmentModelKey;
  palette: RecolorPalette | null;
  paletteKey: string;
  autoRotate: boolean;
  reducedMotion: boolean;
  active: boolean;
  /** Incrémenté par le bouton « Recentrer » pour remettre la pièce de face. */
  resetKey: number;
  fallbackText: string;
  ariaLabel: string;
  onReady: () => void;
}

function ViewerRig({
  model,
  palette,
  paletteKey,
  autoRotate,
  reduced,
  resetKey,
  drag,
  onReset,
  onReady,
}: {
  model: GarmentModelKey;
  palette: RecolorPalette | null;
  paletteKey: string;
  autoRotate: boolean;
  reduced: boolean;
  resetKey: number;
  drag: RefObject<DragRotateState>;
  onReset: () => void;
  onReady: () => void;
}) {
  const group = useRef<THREE.Group>(null);
  const autoYaw = useRef(0);
  const current = useRef({ yaw: 0, pitch: 0 });

  useEffect(() => {
    onReady();
  }, [onReady]);

  useEffect(() => {
    onReset();
    autoYaw.current = 0;
  }, [resetKey, onReset]);

  useFrame((_, delta) => {
    const node = group.current;
    if (!node) {
      return;
    }

    const dt = Math.min(delta, 0.05);

    if (autoRotate && !reduced && !drag.current.dragging) {
      autoYaw.current += dt * 0.5;
    }

    const targetYaw = autoYaw.current + drag.current.yaw;
    const targetPitch = drag.current.pitch;
    const ease = 1 - Math.exp(-dt * 5.5);

    current.current.yaw += (targetYaw - current.current.yaw) * ease;
    current.current.pitch += (targetPitch - current.current.pitch) * ease;

    node.rotation.y = current.current.yaw;
    node.rotation.x = current.current.pitch;
  });

  return (
    <group ref={group}>
      <GarmentModel model={model} palette={palette} paletteKey={paletteKey} />
    </group>
  );
}

/** Scène de la visionneuse produit : glisser pour pivoter, rotation auto, recentrage. */
export default function GarmentViewerScene({
  model,
  palette,
  paletteKey,
  autoRotate,
  reducedMotion,
  active,
  resetKey,
  fallbackText,
  ariaLabel,
  onReady,
}: GarmentViewerSceneProps) {
  const drag = useDragRotate();

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className="absolute inset-0 cursor-grab touch-pan-y select-none active:cursor-grabbing"
      {...drag.handlers}
    >
      <Canvas
        dpr={[1, 1.75]}
        frameloop={active ? "always" : "never"}
        camera={{ fov: 24, position: [0, -0.06, 5.8], near: 0.1, far: 40 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        fallback={
          <div className="absolute inset-0 grid place-items-center px-8 text-center">
            <p className="max-w-[16rem] text-xs leading-relaxed text-on-night-muted">{fallbackText}</p>
          </div>
        }
      >
        <CameraRig model={model} />
        <StudioLighting />
        <Suspense fallback={null}>
          <ViewerRig
            model={model}
            palette={palette}
            paletteKey={paletteKey}
            autoRotate={autoRotate}
            reduced={reducedMotion}
            resetKey={resetKey}
            drag={drag.state}
            onReset={drag.reset}
            onReady={onReady}
          />
        </Suspense>
        <ContactShadows
          position={[0, VIEWER_FRAMING[model].shadowY, 0]}
          opacity={0.5}
          scale={6}
          blur={3}
          far={2.6}
          resolution={512}
          color="#000000"
        />
      </Canvas>
    </div>
  );
}
