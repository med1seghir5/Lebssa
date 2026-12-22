// Store de limitation de débit adossé à Redis (partagé entre instances).
// Sans `REDIS_URL`, `createRateLimitStore` renvoie `undefined` et les limiteurs
// conservent leur store mémoire par défaut.
import type { Store } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { getRedis, isRedisEnabled, redisKey } from "../config/redis";
import { ApiError } from "../utils/api-response";

export interface RateLimitStoreOptions {
  /** Identifiant unique du limiteur, ex. `auth:login` — préfixe des clés Redis. */
  prefix: string;
  /**
   * `true` : une panne Redis lève `503 SERVICE_UNAVAILABLE` (limiteurs auth,
   * protection anti-bruteforce maintenue).
   * `false` : la requête est laissée passer (limiteur global, disponibilité).
   */
  failClosed: boolean;
}

type RedisReply = boolean | number | string | Array<boolean | number | string>;

function logStoreFailure(operation: string, error: unknown): void {
  console.error(
    `[redis] Rate limit store ${operation} failed:`,
    error instanceof Error ? error.message : error,
  );
}

/**
 * Applique la politique de panne à un store : `increment` lève une `ApiError`
 * 503 (fail-closed) ou renvoie `{ totalHits: 0 }` (fail-open) ; `decrement` et
 * `resetKey` ne font jamais échouer une requête.
 */
export function withFailurePolicy(store: Store, failClosed: boolean): Store {
  return {
    init: (options) => store.init?.(options),
    increment: async (key) => {
      try {
        return await store.increment(key);
      } catch (error) {
        logStoreFailure("increment", error);
        if (failClosed) {
          throw ApiError.serviceUnavailable(
            "SERVICE_UNAVAILABLE",
            "Service temporarily unavailable",
          );
        }
        return { totalHits: 0, resetTime: undefined };
      }
    },
    decrement: async (key) => {
      try {
        await store.decrement(key);
      } catch (error) {
        logStoreFailure("decrement", error);
      }
    },
    resetKey: async (key) => {
      try {
        await store.resetKey(key);
      } catch (error) {
        logStoreFailure("resetKey", error);
      }
    },
  };
}

/**
 * Crée un store de limitation de débit Redis, ou `undefined` si Redis n'est pas
 * configuré. Le client est résolu paresseusement à chaque commande : la création
 * du store est sûre au chargement des modules, avant `connectRedis()`.
 */
export function createRateLimitStore(options: RateLimitStoreOptions): Store | undefined {
  if (!isRedisEnabled()) {
    return undefined;
  }

  const prefix = `${redisKey("ratelimit", ...options.prefix.split(":"))}:`;

  const store = new RedisStore({
    prefix,
    sendCommand: (...args: string[]) =>
      getRedis().sendCommand(args) as unknown as Promise<RedisReply>,
  });

  return withFailurePolicy(store, options.failClosed);
}
