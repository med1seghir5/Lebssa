import { ViewTransition } from "react";
import type { ReactNode } from "react";

/**
 * Fondu entre les pages : l'ancienne page s'efface (0,2 s), la nouvelle arrive
 * (0,3 s), via le `<ViewTransition>` de React 19.3 (API View Transitions du
 * navigateur ; sans support, changement de page normal).
 * Le `template.tsx` se remonte à chaque navigation : c'est lui qui déclenche
 * la sortie et l'entrée. Désactivé par la règle `prefers-reduced-motion`.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-fade" exit="page-fade" default="none">
      {children}
    </ViewTransition>
  );
}
