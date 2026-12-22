// Notification — module interne sans entrée HTTP : seul le destinataire est validé
// avant tout appel à Resend.
import { z } from "zod";

export const recipientEmailSchema = z
  .string()
  .trim()
  .max(254, "Email must be at most 254 characters")
  .pipe(z.email("Invalid email address"));
