import { env } from "../../src/config/env";

export function assertTestEnvironment(): void {
  const databaseName = new URL(env.DATABASE_URL).pathname.replace(/^\//, "");

  if (env.NODE_ENV !== "test" || !databaseName.endsWith("_test")) {
    throw new Error(
      "Auth tests must run with NODE_ENV=test and a PostgreSQL database whose name ends with _test",
    );
  }
}

assertTestEnvironment();
