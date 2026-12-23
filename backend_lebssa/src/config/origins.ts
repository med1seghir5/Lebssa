// Origines frontend autorisées (CORS + CSRF) : CORS_ORIGIN puis CORS_EXTRA_ORIGINS.
import { env } from "./env";

export function getAllowedOrigins(): string[] {
  const origins = [new URL(env.CORS_ORIGIN).origin];
  for (const origin of env.CORS_EXTRA_ORIGINS ?? []) {
    const normalized = new URL(origin).origin;
    if (!origins.includes(normalized)) {
      origins.push(normalized);
    }
  }
  return origins;
}
