// Origines frontend autorisées (CORS + CSRF) : CORS_ORIGIN, CORS_EXTRA_ORIGINS
// puis le domaine public de production (toujours autorisé).
import { env } from "./env";

const PUBLIC_SITE_ORIGINS = ["https://www.lebassti.com", "https://lebassti.com"] as const;

export function getAllowedOrigins(): string[] {
  const origins = [new URL(env.CORS_ORIGIN).origin];
  const add = (value: string) => {
    const normalized = new URL(value).origin;
    if (!origins.includes(normalized)) {
      origins.push(normalized);
    }
  };

  for (const origin of env.CORS_EXTRA_ORIGINS ?? []) {
    add(origin);
  }
  for (const origin of PUBLIC_SITE_ORIGINS) {
    add(origin);
  }
  return origins;
}
