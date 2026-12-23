import { z } from "zod";
import type { Dictionary } from "@/i18n/dictionaries/fr";

export type AuthErrorMessages = Dictionary["auth"]["errors"];

interface MessageBundle {
  errors: AuthErrorMessages;
  required: string;
}

/** Longueur en octets UTF-8 (la politique backend raisonne en octets, pas en caractères). */
function utf8Length(value: string): number {
  return new TextEncoder().encode(value).length;
}

function nameSchema(messages: MessageBundle) {
  return z
    .string()
    .trim()
    .min(1, messages.required)
    .max(100, messages.errors.nameMax);
}

function emailSchema(messages: MessageBundle) {
  return z
    .string()
    .trim()
    .min(1, messages.required)
    .pipe(z.email(messages.errors.email));
}

/** Politique de mot de passe — miroir de `auth.validation.ts` côté backend. */
function newPasswordSchema(messages: MessageBundle) {
  return z
    .string()
    .superRefine((value, ctx) => {
      if (utf8Length(value) < 8) {
        ctx.addIssue({ code: "custom", message: messages.errors.passwordMin });
        return;
      }
      if (utf8Length(value) > 72) {
        ctx.addIssue({ code: "custom", message: messages.errors.passwordMax });
        return;
      }
      if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/[0-9]/.test(value)) {
        ctx.addIssue({ code: "custom", message: messages.errors.passwordPolicy });
      }
    });
}

export function createLoginSchema(messages: MessageBundle) {
  return z.object({
    email: emailSchema(messages),
    password: z.string().min(1, messages.required),
  });
}

export type LoginValues = z.infer<ReturnType<typeof createLoginSchema>>;

export function createRegisterSchema(messages: MessageBundle) {
  return z
    .object({
      firstName: nameSchema(messages),
      lastName: nameSchema(messages),
      email: emailSchema(messages),
      password: newPasswordSchema(messages),
      confirmPassword: z.string().min(1, messages.required),
    })
    .refine((values) => values.password === values.confirmPassword, {
      message: messages.errors.confirmMismatch,
      path: ["confirmPassword"],
    });
}

export type RegisterValues = z.infer<ReturnType<typeof createRegisterSchema>>;

export function createForgotPasswordSchema(messages: MessageBundle) {
  return z.object({
    email: emailSchema(messages),
  });
}

export type ForgotPasswordValues = z.infer<ReturnType<typeof createForgotPasswordSchema>>;

export function createResetPasswordSchema(messages: MessageBundle) {
  return z
    .object({
      password: newPasswordSchema(messages),
      confirmPassword: z.string().min(1, messages.required),
    })
    .refine((values) => values.password === values.confirmPassword, {
      message: messages.errors.confirmMismatch,
      path: ["confirmPassword"],
    });
}

export type ResetPasswordValues = z.infer<ReturnType<typeof createResetPasswordSchema>>;
