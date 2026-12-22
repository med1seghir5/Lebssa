import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../generated/prisma/client";
import { env } from "./env";

/**
 * Client Prisma — singleton partagé par tous les modules (adaptateur `PrismaPg`,
 * pool `pg` aux réglages par défaut). Seul point d'accès à la base PostgreSQL ;
 * ne jamais importer `@prisma/client`.
 *
 * Options de transaction par défaut (Prisma) : maxWait 2 s, timeout 5 s,
 * isolation READ COMMITTED — suffisant car les mises à jour sensibles à la
 * concurrence (stock, session, jeton de reset) sont des `updateMany` conditionnels.
 */
const adapter = new PrismaPg(
  { connectionString: env.DATABASE_URL },
  {
    onPoolError: (error) => {
      // Placeholder console — remplacé par le logger structuré (Prompt 22).
      console.error("[database] PostgreSQL pool error:", error.message);
    },
    onConnectionError: (error) => {
      console.error("[database] PostgreSQL connection error:", error.message);
    },
  },
);

export const prisma = new PrismaClient({ adapter });

/**
 * Client de base accepté par les services : le singleton ou le client
 * transactionnel (`tx`) d'une transaction interactive Prisma.
 */
export type DbClient = PrismaClient | Prisma.TransactionClient;

/** Sonde de joignabilité PostgreSQL (`SELECT 1`), utilisée au démarrage du serveur. */
export async function checkDatabaseConnection(): Promise<void> {
  await prisma.$queryRaw`SELECT 1`;
}
