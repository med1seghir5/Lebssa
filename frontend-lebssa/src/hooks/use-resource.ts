"use client";

import { useCallback, useEffect, useRef, useState, type DependencyList } from "react";
import { isAbortError } from "@/lib/api-client";

export type ResourceStatus = "idle" | "loading" | "success" | "error";

export interface ResourceState<T> {
  status: ResourceStatus;
  data: T | null;
  error: unknown;
  reload: () => void;
}

interface Settled<T> {
  /** Clé de la requête à laquelle ce résultat correspond. */
  key: string;
  status: "success" | "error";
  data: T | null;
  error: unknown;
}

/**
 * Charge une ressource asynchrone (typiquement un appel `api-client`) avec annulation
 * automatique, état de chargement et rechargement manuel.
 *
 * L'état « loading » est dérivé (aucun `setState` synchrone dans l'effet) : un résultat
 * n'est retenu que s'il correspond à la requête courante, ce qui évite aussi les
 * réponses obsolètes quand les dépendances changent en cours de vol.
 */
export function useResource<T>(
  loader: (signal: AbortSignal) => Promise<T>,
  deps: DependencyList,
  enabled = true,
  /** Données déjà rendues par le serveur : affichées immédiatement, sans fetch initial. */
  initialData?: T,
): ResourceState<T> {
  const depsKey = JSON.stringify(deps);
  const [reloadKey, setReloadKey] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(() =>
    initialData === undefined
      ? null
      : { key: `${depsKey}|0`, status: "success", data: initialData, error: null },
  );

  const requestKey = `${depsKey}|${reloadKey}`;
  const skipInitialFetch = useRef(initialData !== undefined);

  const loaderRef = useRef(loader);
  useEffect(() => {
    loaderRef.current = loader;
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }
    if (skipInitialFetch.current) {
      skipInitialFetch.current = false;
      return;
    }

    const controller = new AbortController();
    let active = true;

    loaderRef
      .current(controller.signal)
      .then((data) => {
        if (active) {
          setSettled({ key: requestKey, status: "success", data, error: null });
        }
      })
      .catch((error: unknown) => {
        if (!active || isAbortError(error)) {
          return;
        }
        setSettled({ key: requestKey, status: "error", data: null, error });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [requestKey, enabled]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  if (!enabled) {
    return { status: "idle", data: null, error: null, reload };
  }

  const current = settled && settled.key === requestKey ? settled : null;
  if (!current) {
    return { status: "loading", data: null, error: null, reload };
  }

  return { status: current.status, data: current.data, error: current.error, reload };
}
