import "dotenv/config";
import { z } from "zod";

/**
 * Erreur de configuration : ne porte que des noms de variables et des règles,
 * jamais les valeurs fournies.
 */
export class ConfigError extends Error {
  readonly issues: Record<string, string[]>;

  constructor(issues: Record<string, string[]>) {
    super(`Invalid environment variables: ${Object.keys(issues).join(", ")}`);
    this.name = "ConfigError";
    this.issues = issues;
  }
}

const durationSchema = z
  .string()
  .regex(/^\d+[smhd]$/, "Duration must use the format <number><s|m|h|d>")
  .refine((value) => Number.parseInt(value, 10) > 0, "Duration must be greater than zero");

/** Vrai si la chaîne est une URL valide réduite à une origine (pas de chemin, query ni fragment). */
function isOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    return url.pathname === "/" && url.search === "" && url.hash === "";
  } catch {
    return false;
  }
}

/** Vrai si la chaîne est une URL valide de schéma PostgreSQL. */
function isPostgresUrl(value: string): boolean {
  try {
    const protocol = new URL(value).protocol;
    return protocol === "postgresql:" || protocol === "postgres:";
  } catch {
    return false;
  }
}

/** Les `refine` Zod 4 s'exécutent même quand la vérification de base échoue : rester défensif. */
function originSchema(label: string) {
  return z
    .url(`${label} must be a valid URL`)
    .refine(isOrigin, `${label} must be an origin without path, query, or hash`);
}

const databaseUrlSchema = z
  .url("DATABASE_URL must be a valid URL")
  .refine(isPostgresUrl, "DATABASE_URL must use the postgresql:// or postgres:// protocol");

function isRedisUrl(value: string): boolean {
  try {
    const protocol = new URL(value).protocol;
    return protocol === "redis:" || protocol === "rediss:";
  } catch {
    return false;
  }
}

/** Optionnel : absent ou vide = Redis désactivé (limiteurs en mémoire, aucun cache). */
const redisUrlSchema = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    return trimmed === "" ? undefined : trimmed;
  },
  z
    .string()
    .refine(isRedisUrl, "REDIS_URL must use the redis:// or rediss:// protocol")
    .optional(),
);

/** Origines frontend supplémentaires (liste séparée par des virgules), validées une à une. */
const extraOriginsSchema = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    if (trimmed === "") return undefined;
    return trimmed
      .split(",")
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
  },
  z.array(originSchema("CORS_EXTRA_ORIGINS")).optional(),
);

const resendFromEmailSchema = z
  .string()
  .trim()
  .min(1, "RESEND_FROM_EMAIL is required")
  .refine((value) => {
    const match = /<([^<>]+)>\s*$/.exec(value);
    const address = match?.[1] ?? value;
    return z.email().safeParse(address).success;
  }, "RESEND_FROM_EMAIL must be a valid email address or a display name <address>");

/** Motifs des valeurs d'exemple de `.env.example` — refusés lorsque `NODE_ENV=production`. */
const PLACEHOLDER_PATTERNS: readonly RegExp[] = [
  /change[-_]?me/i,
  /your[-_]/i,
  /placeholder/i,
  /replace[-_]?(with|me)/i,
  /x{4,}/i,
  /example\.com/i,
  /:password@/i,
];

const PLACEHOLDER_CHECKED_KEYS = [
  "DATABASE_URL",
  "JWT_ACCESS_SECRET",
  "JWT_REFRESH_SECRET",
  "RESEND_API_KEY",
  "RESEND_FROM_EMAIL",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
] as const;

function looksLikePlaceholder(value: string): boolean {
  return PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(value));
}

export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce
      .number()
      .int()
      .min(1, "PORT must be between 1 and 65535")
      .max(65535, "PORT must be between 1 and 65535")
      .default(4000),
    DATABASE_URL: databaseUrlSchema,
    REDIS_URL: redisUrlSchema,

    JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
    JWT_REFRESH_SECRET: z.string().min(32, "JWT_REFRESH_SECRET must be at least 32 characters"),
    JWT_ACCESS_EXPIRES_IN: durationSchema.default("15m"),
    JWT_REFRESH_EXPIRES_IN: durationSchema.default("7d"),
    JWT_ISSUER: z.string().trim().min(1).default("lebassti-api"),
    JWT_AUDIENCE: z.string().trim().min(1).default("lebassti-web"),

    FRONTEND_URL: originSchema("FRONTEND_URL").default("http://localhost:3000"),
    PASSWORD_RESET_TOKEN_TTL_MINUTES: z.coerce.number().int().min(15).max(30).default(30),

    RESEND_API_KEY: z.string().min(1, "RESEND_API_KEY is required"),
    RESEND_FROM_EMAIL: resendFromEmailSchema,

    CLOUDINARY_CLOUD_NAME: z.string().min(1, "CLOUDINARY_CLOUD_NAME is required"),
    CLOUDINARY_API_KEY: z.string().min(1, "CLOUDINARY_API_KEY is required"),
    CLOUDINARY_API_SECRET: z.string().min(1, "CLOUDINARY_API_SECRET is required"),

    CORS_ORIGIN: originSchema("CORS_ORIGIN").default("http://localhost:3000"),
    CORS_EXTRA_ORIGINS: extraOriginsSchema,
    LOW_STOCK_THRESHOLD: z.coerce.number().int().min(0).max(1000).default(5),
  })
  .superRefine((data, ctx) => {
    if (data.JWT_ACCESS_SECRET === data.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: "custom",
        path: ["JWT_REFRESH_SECRET"],
        message: "JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different",
      });
    }

    if (data.NODE_ENV === "production") {
      for (const key of PLACEHOLDER_CHECKED_KEYS) {
        if (looksLikePlaceholder(data[key])) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: "Placeholder values are not allowed in production",
          });
        }
      }
    }
  });

export type Env = Readonly<z.infer<typeof envSchema>>;

function groupIssues(error: z.ZodError): Record<string, string[]> {
  const grouped: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : "env";
    const messages = grouped[key] ?? [];
    messages.push(issue.message);
    grouped[key] = messages;
  }
  return grouped;
}

/**
 * Valide une source d'environnement brute sans lire `process.env` (testable) ;
 * lève `ConfigError` si la configuration est invalide.
 */
export function parseEnv(raw: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ConfigError(groupIssues(parsed.error));
  }
  return Object.freeze(parsed.data);
}

/** Avertissements non bloquants de configuration en production (valeurs restées locales). */
export function collectProductionWarnings(data: Env): string[] {
  if (data.NODE_ENV !== "production") {
    return [];
  }

  const warnings: string[] = [];
  for (const key of ["CORS_ORIGIN", "FRONTEND_URL"] as const) {
    const hostname = new URL(data[key]).hostname;
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") {
      warnings.push(`${key} still points to a local host in production`);
    }
  }
  for (const origin of data.CORS_EXTRA_ORIGINS ?? []) {
    const hostname = new URL(origin).hostname;
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") {
      warnings.push("CORS_EXTRA_ORIGINS still contains a local host in production");
    }
  }
  return warnings;
}

function loadEnv(): Env {
  try {
    return parseEnv(process.env);
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error("Invalid environment variables:");
      console.error(error.issues);
    }
    throw error;
  }
}

/** Configuration validée, figée, lue une seule fois au démarrage. */
export const env: Env = loadEnv();
