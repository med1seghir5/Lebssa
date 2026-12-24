// Provisionnement contrôlé du premier compte ADMIN — hors API HTTP.
// Usage : npm run admin:create (saisie interactive, mot de passe masqué en terminal).
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { z } from "zod";
import { prisma } from "../config/database";
import { env } from "../config/env";
import { hashPassword } from "../modules/auth/auth.password";
import {
  emailSchema,
  nameSchema,
  passwordSchema,
} from "../modules/auth/auth.validation";

let bufferedLines: string[] | null = null;
let bufferedLineIndex = 0;

async function bufferStdin(): Promise<void> {
  let input = "";
  for await (const chunk of stdin) {
    input += chunk.toString();
  }
  bufferedLines = input.split(/\r?\n/);
}

function readBufferedLine(prompt: string): string {
  const line = bufferedLines?.[bufferedLineIndex];
  bufferedLineIndex += 1;
  stdout.write(`${prompt}\n`);

  if (line === undefined) {
    throw new Error("Not enough input lines");
  }

  return line;
}

async function readVisible(prompt: string): Promise<string> {
  if (bufferedLines !== null) {
    return readBufferedLine(prompt).trim();
  }

  const rl = createInterface({ input: stdin, output: stdout });
  try {
    return (await rl.question(prompt)).trim();
  } finally {
    rl.close();
  }
}

function readHidden(prompt: string): Promise<string> {
  if (bufferedLines !== null) {
    return Promise.resolve(readBufferedLine(prompt));
  }

  return new Promise((resolve, reject) => {
    stdout.write(prompt);
    const previousRawMode = stdin.isRaw;
    let value = "";

    const cleanup = (): void => {
      stdin.off("data", onData);
      stdin.setRawMode(previousRawMode);
      stdin.pause();
    };

    const onData = (chunk: Buffer | string): void => {
      const text = chunk.toString();

      for (const char of text) {
        if (char === "\r" || char === "\n") {
          cleanup();
          stdout.write("\n");
          resolve(value);
          return;
        }
        if (char === "\u0003") {
          cleanup();
          stdout.write("\n");
          reject(new Error("Aborted"));
          return;
        }
        if (char === "\u007f" || char === "\b") {
          value = value.slice(0, -1);
          continue;
        }
        if (char >= " ") {
          value += char;
        }
      }
    };

    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    stdin.on("data", onData);
  });
}

const adminInputSchema = z
  .strictObject({
    firstName: nameSchema,
    lastName: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

async function main(): Promise<void> {
  console.log("Lebassti — création contrôlée d'un compte ADMIN (hors API)");

  if (!stdin.isTTY) {
    await bufferStdin();
  }

  const firstName = await readVisible("Prénom : ");
  const lastName = await readVisible("Nom : ");
  const email = await readVisible("E-mail : ");
  const password = await readHidden("Mot de passe : ");
  const confirmPassword = await readHidden("Confirmer le mot de passe : ");

  const parsed = adminInputSchema.safeParse({
    firstName,
    lastName,
    email,
    password,
    confirmPassword,
  });

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path.join(".");
      console.error(`- ${field}: ${issue.message}`);
    }
    process.exitCode = 1;
    return;
  }

  if (env.NODE_ENV === "production") {
    const confirmation = await readVisible(
      'Environnement de production. Tapez "CREATE_ADMIN" pour confirmer : ',
    );
    if (confirmation !== "CREATE_ADMIN") {
      console.error("Création annulée.");
      process.exitCode = 1;
      return;
    }
  }

  const data = parsed.data;
  const existing = await prisma.user.findUnique({
    where: { email: data.email },
    select: { id: true, role: true },
  });

  if (existing) {
    console.error(
      existing.role === "ADMIN"
        ? "Un compte ADMIN existe déjà pour cet e-mail."
        : `Un compte existe déjà pour cet e-mail avec le rôle ${existing.role}; promotion automatique refusée.`,
    );
    process.exitCode = 1;
    return;
  }

  const passwordHash = await hashPassword(data.password);
  await prisma.user.create({
    data: {
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      passwordHash,
      role: "ADMIN",
    },
  });

  console.log("Compte ADMIN créé avec succès.");
}

void main()
  .catch(() => {
    console.error("Échec de la création du compte ADMIN. Vérifiez la configuration.");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
