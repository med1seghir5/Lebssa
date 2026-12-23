"use client";

import { ContactShadows } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { GarmentModel } from "./garment-model";
import { HERO_ECRU } from "./model-config";
import { StudioLighting } from "./studio-lighting";
import { useDragRotate, type DragRotateState } from "./use-drag-rotate";

const BASE_YAW = -0.34;

export interface HeroGarmentSceneProps {
  /** Progression de sortie du hero (0 → 1), lue à chaque frame sans re-render React. */
  exitProgressRef: RefObject<number>;
  reducedMotion: boolean;
  /** `false` met le rendu en pause (scène hors écran). */
  active: boolean;
  fallbackText: string;
  ariaLabel: string;
  onReady: () => void;
}

function HeroRig({
  drag,
  exitRef,
  reduced,
  onReady,
}: {
  drag: RefObject<DragRotateState>;
  exitRef: RefObject<number>;
  reduced: boolean;
  onReady: () => void;
}) {
  const group = useRef<THREE.Group>(null);
  const current = useRef({ yaw: 0, pitch: 0 });
  const { pointer } = useThree();

  useEffect(() => {
    onReady();
  }, [onReady]);

  useFrame((state, delta) => {
    const node = group.current;
    if (!node) {
      return;
    }

    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const dragState = drag.current;

    let targetYaw: number;
    let targetPitch: number;

    if (reduced) {
      targetYaw = dragState.yaw;
      targetPitch = dragState.pitch;
    } else {
      targetYaw = dragState.yaw + Math.sin(t * 0.32) * 0.2 + pointer.x * 0.34;
      targetPitch = dragState.pitch - pointer.y * 0.1;
    }

    const ease = 1 - Math.exp(-dt * 4.2);
    current.current.yaw += (targetYaw - current.current.yaw) * ease;
    current.current.pitch += (targetPitch - current.current.pitch) * ease;

    const exit = exitRef.current ?? 0;
    node.rotation.y = BASE_YAW + current.current.yaw + exit * 1.15;
    node.rotation.x = current.current.pitch + exit * 0.16;
    node.position.y = (reduced ? 0 : Math.sin(t * 0.85) * 0.035) - exit * 0.9;
    node.scale.setScalar(1 - exit * 0.1);
  });

  return (
    <group ref={group}>
      <GarmentModel model="hoodie" paletteKey="hero-ecru" palette={HERO_ECRU} />
    </group>
  );
}

/**
 * Scène du hero : sweat écru flottant dans un studio encre, rotation douce au repos,
 * parallaxe au pointeur, glisser pour pivoter, sortie liée au défilement.
 */
export default function HeroGarmentScene({
  exitProgressRef,
  reducedMotion,
  active,
  fallbackText,
  ariaLabel,
  onReady,
}: HeroGarmentSceneProps) {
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
        camera={{ fov: 24, position: [0, -0.08, 6.1], near: 0.1, far: 40 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        fallback={
          <div className="absolute inset-0 grid place-items-center px-8 text-center">
            <p className="max-w-[16rem] text-xs leading-relaxed text-on-night-muted">{fallbackText}</p>
          </div>
        }
      >
        <StudioLighting />
        <Suspense fallback={null}>
          <HeroRig drag={drag.state} exitRef={exitProgressRef} reduced={reducedMotion} onReady={onReady} />
        </Suspense>
        <ContactShadows
          position={[0, -1.5, 0]}
          opacity={0.5}
          scale={6.5}
          blur={3}
          far={2.4}
          resolution={512}
          color="#000000"
        />
      </Canvas>
    </div>
  );
}
