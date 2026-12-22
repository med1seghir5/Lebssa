import { z } from "zod";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export const emailSchema = z
  .string()
  .trim()
  .max(254, "Email must be at most 254 characters")
  .transform((value) => normalizeEmail(value))
  .pipe(z.email("Invalid email address"));

export const nameSchema = z
  .string()
  .trim()
  .min(1, "This field is required")
  .max(100)
  .regex(/^[^\u0000-\u001F\u007F]+$/, "Invalid characters");

const passwordPolicySchema = z.string().superRefine((value, ctx) => {
  const byteLength = Buffer.byteLength(value, "utf8");

  if (byteLength < 8) {
    ctx.addIssue({ code: "custom", message: "Password must be at least 8 bytes" });
  }
  if (byteLength > 72) {
    ctx.addIssue({ code: "custom", message: "Password must be at most 72 bytes" });
  }
  if (!/[a-z]/.test(value)) {
    ctx.addIssue({ code: "custom", message: "Password must contain a lowercase letter" });
  }
  if (!/[A-Z]/.test(value)) {
    ctx.addIssue({ code: "custom", message: "Password must contain an uppercase letter" });
  }
  if (!/[0-9]/.test(value)) {
    ctx.addIssue({ code: "custom", message: "Password must contain a digit" });
  }
});

const loginPasswordSchema = z
  .string()
  .min(1, "Password is required")
  .refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Password must be at most 72 bytes",
  );

export const registerSchema = z
  .strictObject({
    firstName: nameSchema,
    lastName: nameSchema,
    email: emailSchema,
    password: passwordPolicySchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: loginPasswordSchema,
});

export const forgotPasswordSchema = z.strictObject({
  email: emailSchema,
});

const resetTokenSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{43}$/, "Invalid reset token")
  .max(128);

export const resetPasswordSchema = z
  .strictObject({
    token: resetTokenSchema,
    password: passwordPolicySchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export { passwordPolicySchema as passwordSchema };
