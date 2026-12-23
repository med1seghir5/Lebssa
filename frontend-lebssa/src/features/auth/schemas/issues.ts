import type { ZodError } from "zod";

/** Première erreur par champ d'un résultat Zod, prête à alimenter les formulaires. */
export function toFieldErrors(error: ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!(key in fields)) {
      fields[key] = issue.message;
    }
  }
  return fields;
}
