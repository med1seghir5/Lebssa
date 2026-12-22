import bcrypt from "bcrypt";

/** Coût bcrypt centralisé — ne pas abaisser sans revue de sécurité. */
export const BCRYPT_COST = 12;

/** Hash factice valide (coût 12), utilisé pour égaliser le temps de réponse d'un e-mail inconnu. */
export const DUMMY_PASSWORD_HASH =
  "$2b$12$g4RSv.c7uJJv4jIsOM8ocuDuEmhnsSiOQUzqHOJxy9sEXBuy4TrQa";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}
