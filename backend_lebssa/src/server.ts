import type { Server } from "node:http";
import { createApp } from "./app";
import { checkDatabaseConnection, prisma } from "./config/database";
import { collectProductionWarnings, env } from "./config/env";
import { closeRedis, connectRedis } from "./config/redis";
import { registerShutdownHook, runShutdownHooks } from "./config/shutdown";

const SHUTDOWN_TIMEOUT_MS = 10_000;
const DATABASE_STARTUP_ATTEMPTS = 3;
const DATABASE_STARTUP_RETRY_MS = 1_000;

let shuttingDown = false;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Vérifie la base au démarrage (tentatives bornées) avant d'ouvrir le port HTTP. */
async function waitForDatabase(): Promise<void> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= DATABASE_STARTUP_ATTEMPTS; attempt += 1) {
    try {
      await checkDatabaseConnection();
      return;
    } catch (error) {
      lastError = error;
      if (attempt < DATABASE_STARTUP_ATTEMPTS) {
        console.warn(
          `[server] Database unreachable (attempt ${attempt}/${DATABASE_STARTUP_ATTEMPTS}), retrying...`,
        );
        await delay(DATABASE_STARTUP_RETRY_MS);
      }
    }
  }

  console.error(
    "[server] Database unreachable at startup:",
    lastError instanceof Error ? lastError.message : lastError,
  );
  throw new Error("Database unreachable at startup");
}

function closeHttpServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

/** Arrêt propre : ferme le serveur HTTP puis la connexion Prisma, avec coupe-circuit. */
async function shutdown(signal: string, exitCode = 0): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[server] ${signal} received, shutting down`);

  const forceExit = setTimeout(() => {
    console.error("[server] Forced shutdown after timeout");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExit.unref();

  await runShutdownHooks();
  clearTimeout(forceExit);
  process.exit(exitCode);
}

async function start(): Promise<void> {
  for (const warning of collectProductionWarnings(env)) {
    console.warn(`[config] ${warning}`);
  }

  await waitForDatabase();
  await connectRedis();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`[server] Lebassti API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  server.on("error", (error: Error) => {
    console.error("[server] HTTP server error:", error.message);
    void shutdown("http-error", 1);
  });

  registerShutdownHook("http", () => closeHttpServer(server));
  registerShutdownHook("redis", () => closeRedis());
  registerShutdownHook("database", () => prisma.$disconnect());
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

process.on("unhandledRejection", (reason: unknown) => {
  console.error("[server] Unhandled promise rejection:", reason);
  void shutdown("unhandledRejection", 1);
});

process.on("uncaughtException", (error: Error) => {
  console.error("[server] Uncaught exception:", error);
  void shutdown("uncaughtException", 1);
});

void start().catch(async (error: unknown) => {
  console.error("[server] Failed to start:", error instanceof Error ? error.message : error);
  await closeRedis().catch(() => undefined);
  await prisma.$disconnect().catch(() => undefined);
  process.exit(1);
});
