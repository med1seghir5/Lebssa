import { Resend } from "resend";
import { env } from "../../config/env";

// Intégration Resend — utilisée UNIQUEMENT par le module notifications (Notification).
export const resend = new Resend(env.RESEND_API_KEY);

// Expéditeur vérifié pour les e-mails transactionnels.
export const RESEND_FROM_EMAIL = env.RESEND_FROM_EMAIL;
