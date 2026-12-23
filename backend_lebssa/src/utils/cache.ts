// Cache de lecture adossé à Redis (cache éphémère, jamais source de vérité).
// Redis absent ou injoignable : `getJson` renvoie `null` et `setJson` ne fait rien.
import { createHash } from "node:crypto";
import { getJson, redisKey, setJson } from "../config/redis";

/**
 * Lit la clé `namespace:kind:hash(input)` dans Redis ; en cas d'absence, exécute
 * `load` puis mémorise le résultat `ttlSeconds`. Une erreur de `load` n'est pas cachée.
 */
export async function readThrough<T>(
  namespace: string,
  kind: string,
  input: unknown,
  ttlSeconds: number,
  load: () => Promise<T>,
): Promise<T> {
  const hash = createHash("sha256").update(JSON.stringify(input) ?? "null").digest("hex");
  const key = redisKey(namespace, kind, hash);

  const hit = await getJson<T>(key);
  if (hit !== null) {
    return hit;
  }

  const value = await load();
  await setJson(key, value, ttlSeconds);
  return value;
}
