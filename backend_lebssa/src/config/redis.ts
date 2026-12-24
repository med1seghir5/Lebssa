// Client Redis — compteurs de limitation de débit et cache éphémère.
// JAMAIS source de vérité : les données métier (sessions, paniers, commandes,
// stock…) restent en PostgreSQL ; un FLUSHALL ne doit perdre que caches et compteurs.
import { createClient, type RedisClientType } from "redis";
import { ApiError } from "../utils/api-response";
import { env } from "./env";

/** Préfixe de tous les espaces de noms : isole les environnements sur un Redis partagé. */
const KEY_PREFIX = `lebassti:${env.NODE_ENV}`;

const STARTUP_TIMEOUT_MS = 5_000;
const CLOSE_TIMEOUT_MS = 3_000;
const SCAN_COUNT = 100;

function createRedisClient(): RedisClientType | null {
  if (!env.REDIS_URL) {
    return null;
  }

  const client = createClient({
    url: env.REDIS_URL,
    socket: {
      connectTimeout: 5_000,
      // Reconnexion indéfinie avec backoff plafonné (jamais bloquant pour les requêtes).
      reconnectStrategy: (retries) => Math.min(50 * 2 ** retries, 2_000),
    },
  });

  // Un événement `error` sans écouteur ferait planter le processus. Jamais l'URL.
  client.on("error", (error: Error) => {
    console.error(`[redis] ${error.name}: ${error.message}`);
  });

  return client;
}

const client = createRedisClient();

/** Vrai si `REDIS_URL` est configuré (client existant, pas nécessairement connecté). */
export function isRedisEnabled(): boolean {
  return client !== null;
}

/**
 * Client Redis prêt à l'emploi. Lève `REDIS_UNAVAILABLE` si Redis n'est pas
 * configuré (500, erreur de programmation) ou pas encore prêt (503, panne).
 */
export function getRedis(): RedisClientType {
  if (!client) {
    throw ApiError.internal("REDIS_UNAVAILABLE", "Redis is not configured");
  }
  if (!client.isReady) {
    throw ApiError.serviceUnavailable("REDIS_UNAVAILABLE", "Cache temporarily unavailable");
  }
  return client;
}

function timeoutAfter(ms: number, message: string): Promise<never> {
  return new Promise((_resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    timer.unref();
  });
}

/** Connexion + PING au démarrage. Sans effet si Redis est désactivé. */
export async function connectRedis(): Promise<void> {
  if (!client) {
    return;
  }

  const attempt = (async () => {
    if (!client.isOpen) {
      await client.connect();
    }
    await client.ping();
  })();

  try {
    await Promise.race([attempt, timeoutAfter(STARTUP_TIMEOUT_MS, "Redis connection timed out")]);
  } catch (error) {
    console.error(
      "[redis] Unreachable at startup:",
      error instanceof Error ? error.message : "unknown error",
    );
    throw new Error("Redis unreachable at startup");
  }
}

/** Fermeture propre (QUIT puis destruction forcée si délai dépassé). */
export async function closeRedis(): Promise<void> {
  if (!client || !client.isOpen) {
    return;
  }

  try {
    await Promise.race([client.close(), timeoutAfter(CLOSE_TIMEOUT_MS, "Redis close timed out")]);
  } catch (error) {
    console.warn(
      "[redis] Graceful close failed, forcing disconnect:",
      error instanceof Error ? error.message : error,
    );
    client.destroy();
  }
}

/**
 * Construit une clé `lebassti:<env>:<segment>:…`. Chaque segment doit être non
 * vide et sans blanc, `:`, `*`, `?`, `[` ou `]` (pas de données brutes d'utilisateur).
 */
export function redisKey(...parts: readonly string[]): string {
  if (parts.length === 0) {
    throw new Error("redisKey requires at least one segment");
  }

  const segments = parts.map((part) => {
    const segment = part.trim();
    if (segment.length === 0 || /[\s:*?[\]]/.test(segment)) {
      throw new Error(`Invalid Redis key segment: "${part}"`);
    }
    return segment;
  });

  return [KEY_PREFIX, ...segments].join(":");
}

function assertTtlSeconds(ttlSeconds: number): void {
  if (!Number.isInteger(ttlSeconds) || ttlSeconds <= 0) {
    throw new RangeError("ttlSeconds must be a positive integer");
  }
}

function logFailure(operation: string, key: string, error: unknown): void {
  console.warn(
    `[redis] ${operation} failed for "${key}":`,
    error instanceof Error ? error.message : error,
  );
}

/** Lit une valeur JSON ; cache absent, Redis indisponible ou valeur corrompue → `null`. */
export async function getJson<T>(key: string): Promise<T | null> {
  if (!client || !client.isReady) {
    return null;
  }

  try {
    const raw = await client.get(key);
    if (raw === null) {
      return null;
    }
    return JSON.parse(raw) as T;
  } catch (error) {
    logFailure("GET", key, error);
    return null;
  }
}

/** Écrit une valeur JSON avec TTL obligatoire (secondes). Panne Redis → no-op journalisé. */
export async function setJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  assertTtlSeconds(ttlSeconds);

  const payload = JSON.stringify(value);
  if (payload === undefined) {
    throw new Error("setJson value must be JSON-serializable");
  }

  if (!client || !client.isReady) {
    return;
  }

  try {
    await client.set(key, payload, { expiration: { type: "EX", value: ttlSeconds } });
  } catch (error) {
    logFailure("SET", key, error);
  }
}

/** Supprime une clé. Panne Redis → no-op journalisé. */
export async function delKey(key: string): Promise<void> {
  if (!client || !client.isReady) {
    return;
  }

  try {
    await client.del(key);
  } catch (error) {
    logFailure("DEL", key, error);
  }
}

/**
 * Supprime les clés correspondant à un motif (`SCAN`, jamais `KEYS`). Le motif
 * doit rester dans l'espace de noms `lebassti:<env>:` et ne pas viser tout le
 * préfixe (`lebassti:<env>:*` refusé). Retourne le nombre de clés supprimées.
 */
export async function deleteByPattern(pattern: string): Promise<number> {
  const namespace = `${KEY_PREFIX}:`;
  if (
    !pattern.startsWith(namespace) ||
    pattern.slice(namespace.length).replace(/\*/g, "").length === 0
  ) {
    throw new Error("deleteByPattern only accepts scoped patterns inside the Lebassti namespace");
  }

  if (!client || !client.isReady) {
    return 0;
  }

  let deleted = 0;
  try {
    for await (const key of client.scanIterator({ MATCH: pattern, COUNT: SCAN_COUNT })) {
      deleted += await client.del(key);
    }
  } catch (error) {
    logFailure("SCAN", pattern, error);
  }
  return deleted;
}
