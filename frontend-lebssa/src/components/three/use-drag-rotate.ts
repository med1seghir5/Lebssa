"use client";

import { useCallback, useMemo, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from "react";

export interface DragRotateState {
  /** Rotation horizontale cumulée par l'utilisateur (radians). */
  yaw: number;
  /** Inclinaison verticale bornée (radians). */
  pitch: number;
  dragging: boolean;
}

export interface DragRotateHandlers {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void;
}

/**
 * Fait tourner un objet 3D au glisser (souris ou tactile) sans bloquer le défilement
 * vertical de la page (`touch-action: pan-y` côté conteneur).
 */
export function useDragRotate(sensitivity = 0.0075): {
  state: RefObject<DragRotateState>;
  handlers: DragRotateHandlers;
  /** Remet la rotation utilisateur à zéro (bouton « Recentrer »). */
  reset: () => void;
} {
  const state = useRef<DragRotateState>({ yaw: 0, pitch: 0, dragging: false });
  const last = useRef({ x: 0, y: 0 });

  const handlers = useMemo<DragRotateHandlers>(
    () => ({
      onPointerDown(event) {
        if (event.pointerType === "mouse" && event.button !== 0) {
          return;
        }
        state.current.dragging = true;
        last.current = { x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture?.(event.pointerId);
      },
      onPointerMove(event) {
        if (!state.current.dragging) {
          return;
        }
        const dx = event.clientX - last.current.x;
        const dy = event.clientY - last.current.y;
        last.current = { x: event.clientX, y: event.clientY };
        state.current.yaw += dx * sensitivity;
        state.current.pitch = Math.max(
          -0.35,
          Math.min(0.35, state.current.pitch + dy * sensitivity * 0.5),
        );
      },
      onPointerUp(event) {
        state.current.dragging = false;
        event.currentTarget.releasePointerCapture?.(event.pointerId);
      },
      onPointerCancel() {
        state.current.dragging = false;
      },
    }),
    [sensitivity],
  );

  const reset = useCallback(() => {
    state.current.yaw = 0;
    state.current.pitch = 0;
    state.current.dragging = false;
  }, []);

  return { state, handlers, reset };
}

export function resetDragState(state: RefObject<DragRotateState>): void {
  state.current.yaw = 0;
  state.current.pitch = 0;
}
