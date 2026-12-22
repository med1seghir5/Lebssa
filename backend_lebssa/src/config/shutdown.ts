// Arrêt propre : hooks enregistrés par `server.ts` (HTTP, base de données, futurs clients).
// Les hooks s'exécutent dans l'ordre d'enregistrement (arrêter d'accepter des
// connexions avant de libérer les ressources) ; une défaillance n'empêche pas
// les suivants de s'exécuter.

type ShutdownHook = () => Promise<void> | void;

const hooks: { name: string; run: ShutdownHook }[] = [];

export function registerShutdownHook(name: string, run: ShutdownHook): void {
  hooks.push({ name, run });
}

export async function runShutdownHooks(): Promise<void> {
  const pending = hooks.splice(0, hooks.length);
  for (const hook of pending) {
    try {
      await hook.run();
    } catch (error) {
      console.error(`[shutdown] Hook "${hook.name}" failed:`, error);
    }
  }
}
