import assert from "node:assert/strict";
import { test } from "node:test";
import { ConfigError, collectProductionWarnings, env, parseEnv } from "../../src/config/env";
import "../setup/env";

const VALID_SOURCE: Record<string, string> = {
  NODE_ENV: "test",
  PORT: "4000",
  DATABASE_URL: "postgresql://user:pass@localhost:5432/lebssa_test?schema=public",
  JWT_ACCESS_SECRET: "a".repeat(48),
  JWT_REFRESH_SECRET: "b".repeat(48),
  JWT_ACCESS_EXPIRES_IN: "15m",
  JWT_REFRESH_EXPIRES_IN: "7d",
  JWT_ISSUER: "lebassti-api",
  JWT_AUDIENCE: "lebassti-web",
  FRONTEND_URL: "http://localhost:3000",
  PASSWORD_RESET_TOKEN_TTL_MINUTES: "30",
  RESEND_API_KEY: "re_live_1234567890",
  RESEND_FROM_EMAIL: "Lebassti <no-reply@lebassti.test>",
  CLOUDINARY_CLOUD_NAME: "lebassti-cloud",
  CLOUDINARY_API_KEY: "123456789012345",
  CLOUDINARY_API_SECRET: "abcdef1234567890abcdef1234567890abcdef",
  CORS_ORIGIN: "http://localhost:3000",
};

const OPTIONAL_KEYS = [
  "NODE_ENV",
  "PORT",
  "JWT_ACCESS_EXPIRES_IN",
  "JWT_REFRESH_EXPIRES_IN",
  "JWT_ISSUER",
  "JWT_AUDIENCE",
  "FRONTEND_URL",
  "PASSWORD_RESET_TOKEN_TTL_MINUTES",
  "CORS_ORIGIN",
] as const;

function withEnv(overrides: Record<string, string | undefined>): Record<string, unknown> {
  const source: Record<string, unknown> = { ...VALID_SOURCE, ...overrides };
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) {
      delete source[key];
    }
  }
  return source;
}

function minimalSource(): Record<string, unknown> {
  const source = withEnv({});
  for (const key of OPTIONAL_KEYS) {
    delete source[key];
  }
  return source;
}

function productionSource(overrides: Record<string, string | undefined> = {}): Record<string, unknown> {
  return withEnv({
    NODE_ENV: "production",
    FRONTEND_URL: "https://shop.lebassti.shop",
    CORS_ORIGIN: "https://shop.lebassti.shop",
    RESEND_FROM_EMAIL: "Lebassti <no-reply@lebassti.shop>",
    ...overrides,
  });
}

function expectConfigError(source: Record<string, unknown>, variable: string): ConfigError {
  let captured: ConfigError | undefined;
  assert.throws(
    () => parseEnv(source),
    (error: unknown) => {
      assert.ok(error instanceof ConfigError, "expected a ConfigError");
      captured = error;
      assert.ok(
        (error.issues[variable]?.length ?? 0) > 0,
        `expected at least one issue for ${variable}`,
      );
      return true;
    },
  );
  return captured as ConfigError;
}

test("parseEnv : applique les valeurs par défaut non secrètes", () => {
  const parsed = parseEnv(minimalSource());
  assert.equal(parsed.NODE_ENV, "development");
  assert.equal(parsed.PORT, 4000);
  assert.equal(parsed.JWT_ACCESS_EXPIRES_IN, "15m");
  assert.equal(parsed.JWT_REFRESH_EXPIRES_IN, "7d");
  assert.equal(parsed.JWT_ISSUER, "lebassti-api");
  assert.equal(parsed.JWT_AUDIENCE, "lebassti-web");
  assert.equal(parsed.FRONTEND_URL, "http://localhost:3000");
  assert.equal(parsed.CORS_ORIGIN, "http://localhost:3000");
  assert.equal(parsed.PASSWORD_RESET_TOKEN_TTL_MINUTES, 30);
});

test("parseEnv : refuse chaque variable obligatoire manquante", () => {
  const required = [
    "DATABASE_URL",
    "JWT_ACCESS_SECRET",
    "JWT_REFRESH_SECRET",
    "RESEND_API_KEY",
    "RESEND_FROM_EMAIL",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
  ] as const;

  for (const key of required) {
    expectConfigError(withEnv({ [key]: undefined }), key);
  }
});

test("parseEnv : les secrets JWT doivent être distincts et assez longs", () => {
  const same = expectConfigError(
    withEnv({ JWT_ACCESS_SECRET: "c".repeat(48), JWT_REFRESH_SECRET: "c".repeat(48) }),
    "JWT_REFRESH_SECRET",
  );
  assert.match(same.issues.JWT_REFRESH_SECRET?.join(" ") ?? "", /must be different/);

  expectConfigError(withEnv({ JWT_ACCESS_SECRET: "short" }), "JWT_ACCESS_SECRET");
  expectConfigError(withEnv({ JWT_REFRESH_SECRET: "d".repeat(31) }), "JWT_REFRESH_SECRET");
});

test("parseEnv : PORT est borné et numérique", () => {
  for (const value of ["0", "65536", "-1", "abc", ""]) {
    expectConfigError(withEnv({ PORT: value }), "PORT");
  }
  assert.equal(parseEnv(withEnv({ PORT: "65535" })).PORT, 65535);
  assert.equal(parseEnv(withEnv({ PORT: "1" })).PORT, 1);
});

test("parseEnv : DATABASE_URL doit être une URL PostgreSQL", () => {
  expectConfigError(withEnv({ DATABASE_URL: "mysql://user:pass@localhost:3306/db" }), "DATABASE_URL");
  expectConfigError(withEnv({ DATABASE_URL: "not-a-url" }), "DATABASE_URL");
  assert.equal(
    parseEnv(withEnv({ DATABASE_URL: "postgres://user:pass@localhost:5432/lebssa_test" })).DATABASE_URL,
    "postgres://user:pass@localhost:5432/lebssa_test",
  );
});

test("parseEnv : FRONTEND_URL et CORS_ORIGIN n'acceptent qu'une origine", () => {
  expectConfigError(withEnv({ FRONTEND_URL: "http://localhost:3000/app" }), "FRONTEND_URL");
  expectConfigError(withEnv({ FRONTEND_URL: "http://localhost:3000/?a=1" }), "FRONTEND_URL");
  expectConfigError(withEnv({ CORS_ORIGIN: "http://localhost:3000/app" }), "CORS_ORIGIN");
  expectConfigError(withEnv({ CORS_ORIGIN: "http://localhost:3000#frag" }), "CORS_ORIGIN");
  expectConfigError(withEnv({ CORS_ORIGIN: "" }), "CORS_ORIGIN");
});

test("parseEnv : CORS_EXTRA_ORIGINS accepte une liste d'origines séparées par des virgules", () => {
  assert.equal(parseEnv(withEnv({ CORS_EXTRA_ORIGINS: "" })).CORS_EXTRA_ORIGINS, undefined);
  assert.deepEqual(
    parseEnv(
      withEnv({ CORS_EXTRA_ORIGINS: " https://www.lebassti.com , https://lebassti.com " }),
    ).CORS_EXTRA_ORIGINS,
    ["https://www.lebassti.com", "https://lebassti.com"],
  );
  expectConfigError(
    withEnv({ CORS_EXTRA_ORIGINS: "https://www.lebassti.com/app" }),
    "CORS_EXTRA_ORIGINS",
  );
  expectConfigError(withEnv({ CORS_EXTRA_ORIGINS: "not-a-url" }), "CORS_EXTRA_ORIGINS");
});

test("parseEnv : durées JWT et TTL de réinitialisation bornés", () => {
  for (const value of ["0m", "10x", "15", "-5m"]) {
    expectConfigError(withEnv({ JWT_ACCESS_EXPIRES_IN: value }), "JWT_ACCESS_EXPIRES_IN");
  }
  expectConfigError(withEnv({ JWT_REFRESH_EXPIRES_IN: "0d" }), "JWT_REFRESH_EXPIRES_IN");
  assert.equal(parseEnv(withEnv({ JWT_REFRESH_EXPIRES_IN: "14d" })).JWT_REFRESH_EXPIRES_IN, "14d");

  expectConfigError(withEnv({ PASSWORD_RESET_TOKEN_TTL_MINUTES: "14" }), "PASSWORD_RESET_TOKEN_TTL_MINUTES");
  expectConfigError(withEnv({ PASSWORD_RESET_TOKEN_TTL_MINUTES: "31" }), "PASSWORD_RESET_TOKEN_TTL_MINUTES");
  assert.equal(parseEnv(withEnv({ PASSWORD_RESET_TOKEN_TTL_MINUTES: "15" })).PASSWORD_RESET_TOKEN_TTL_MINUTES, 15);
  assert.equal(parseEnv(withEnv({ PASSWORD_RESET_TOKEN_TTL_MINUTES: "30" })).PASSWORD_RESET_TOKEN_TTL_MINUTES, 30);
});

test("parseEnv : RESEND_FROM_EMAIL accepte adresse nue ou « Nom <adresse> »", () => {
  expectConfigError(withEnv({ RESEND_FROM_EMAIL: "not-an-email" }), "RESEND_FROM_EMAIL");
  expectConfigError(withEnv({ RESEND_FROM_EMAIL: "" }), "RESEND_FROM_EMAIL");
  assert.equal(
    parseEnv(withEnv({ RESEND_FROM_EMAIL: "no-reply@lebassti.test" })).RESEND_FROM_EMAIL,
    "no-reply@lebassti.test",
  );
  assert.equal(
    parseEnv(withEnv({ RESEND_FROM_EMAIL: "Lebassti <no-reply@lebassti.test>" })).RESEND_FROM_EMAIL,
    "Lebassti <no-reply@lebassti.test>",
  );
});

test("parseEnv : NODE_ENV n'accepte que development, test ou production", () => {
  expectConfigError(withEnv({ NODE_ENV: "staging" }), "NODE_ENV");
});

test("parseEnv : les valeurs d'exemple sont refusées en production", () => {
  expectConfigError(
    productionSource({
      JWT_ACCESS_SECRET: "change-me-access-secret-at-least-32-chars",
    }),
    "JWT_ACCESS_SECRET",
  );
  expectConfigError(
    productionSource({ RESEND_API_KEY: "re_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" }),
    "RESEND_API_KEY",
  );
  expectConfigError(
    productionSource({ RESEND_FROM_EMAIL: "Lebassti <no-reply@example.com>" }),
    "RESEND_FROM_EMAIL",
  );
  expectConfigError(
    productionSource({ CLOUDINARY_API_KEY: "your-api-key" }),
    "CLOUDINARY_API_KEY",
  );

  // Les mêmes valeurs restent tolérées hors production.
  assert.doesNotThrow(() =>
    parseEnv(withEnv({ JWT_ACCESS_SECRET: "change-me-access-secret-at-least-32-chars" })),
  );
  assert.doesNotThrow(() => parseEnv(productionSource()));
});

test("parseEnv : les messages ne contiennent jamais les valeurs fournies", () => {
  const secretValue = "s3cr3t-short-value";
  const error = expectConfigError(withEnv({ JWT_ACCESS_SECRET: secretValue }), "JWT_ACCESS_SECRET");
  const serialized = `${error.message} ${JSON.stringify(error.issues)}`;
  assert.equal(serialized.includes(secretValue), false);
});

test("parseEnv : l'objet retourné est figé", () => {
  const parsed = parseEnv(withEnv({}));
  assert.equal(Object.isFrozen(parsed), true);
  // Hors mode strict, l’affectation est ignorée ; Reflect.set signale le refus.
  assert.equal(Reflect.set(parsed, "PORT", 1234), false);
  assert.equal(parsed.PORT, 4000);
});

test("env : la configuration chargée au démarrage est figée", () => {
  assert.equal(Object.isFrozen(env), true);
  assert.equal(env.NODE_ENV, "test");
});

test("collectProductionWarnings : signale les origines locales uniquement en production", () => {
  assert.deepEqual(collectProductionWarnings(parseEnv(withEnv({}))), []);
  assert.deepEqual(collectProductionWarnings(parseEnv(productionSource())), []);

  const warnings = collectProductionWarnings(
    parseEnv(
      productionSource({
        FRONTEND_URL: "http://localhost:3000",
        CORS_ORIGIN: "http://127.0.0.1:3000",
      }),
    ),
  );
  assert.equal(warnings.length, 2);
  assert.match(warnings.join(" "), /CORS_ORIGIN/);
  assert.match(warnings.join(" "), /FRONTEND_URL/);
});

test("parseEnv : REDIS_URL optionnelle, redis:// ou rediss:// uniquement", () => {
  assert.equal(parseEnv(minimalSource()).REDIS_URL, undefined);
  assert.equal(parseEnv(withEnv({ REDIS_URL: "" })).REDIS_URL, undefined);
  assert.equal(parseEnv(withEnv({ REDIS_URL: "   " })).REDIS_URL, undefined);
  assert.equal(
    parseEnv(withEnv({ REDIS_URL: "redis://127.0.0.1:6379/0" })).REDIS_URL,
    "redis://127.0.0.1:6379/0",
  );
  assert.equal(
    parseEnv(withEnv({ REDIS_URL: " rediss://user:pass@redis.lebassti.test:6380/1 " })).REDIS_URL,
    "rediss://user:pass@redis.lebassti.test:6380/1",
  );
  expectConfigError(withEnv({ REDIS_URL: "http://127.0.0.1:6379" }), "REDIS_URL");
  expectConfigError(withEnv({ REDIS_URL: "not-a-url" }), "REDIS_URL");
  expectConfigError(withEnv({ REDIS_URL: 123 }), "REDIS_URL");
});
