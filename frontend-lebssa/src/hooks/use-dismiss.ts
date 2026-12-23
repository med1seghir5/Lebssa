"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Appelle `onDismiss` sur clic extérieur (pointerdown) et sur la touche Échap.
 * Utilisé par les popovers (menu de langue, filtres mobiles…).
 */
export function useDismiss<T extends HTMLElement>(
  ref: RefObject<T | null>,
  onDismiss: () => void,
  active = true,
): void {
  const callbackRef = useRef(onDismiss);
  useEffect(() => {
    callbackRef.current = onDismiss;
  });

  useEffect(() => {
    if (!active) {
      return;
    }

    const handlePointer = (event: PointerEvent) => {
      const node = ref.current;
      if (node && event.target instanceof Node && !node.contains(event.target)) {
        callbackRef.current();
      }
    };

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        callbackRef.current();
      }
    };

    document.addEventListener("pointerdown", handlePointer);
    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("pointerdown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [ref, active]);
}
