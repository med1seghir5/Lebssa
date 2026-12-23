"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * `false` au rendu serveur et pendant l'hydratation, `true` ensuite.
 * Permet de différer les portails et les scènes 3D sans `setState` dans un effet.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
}
