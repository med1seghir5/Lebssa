// Capture des e-mails Resend pour les tests : remplace `resend.emails.send`.
import { resend } from "../../src/integrations/resend";

export type CapturedEmail = Record<string, unknown>;

export function captureResendEmails(options: { fail?: boolean } = {}): {
  sent: CapturedEmail[];
  restore: () => void;
} {
  const emailApi = resend.emails as unknown as {
    send: (payload: CapturedEmail) => Promise<{
      data: { id: string } | null;
      error: { name: string; message: string } | null;
    }>;
  };
  const original = emailApi.send;
  const sent: CapturedEmail[] = [];

  emailApi.send = async (payload) => {
    sent.push(payload);
    if (options.fail) {
      return {
        data: null,
        error: { name: "test_error", message: "forced failure" },
      };
    }
    return { data: { id: `test-email-${sent.length}` }, error: null };
  };

  return {
    sent,
    restore: () => {
      emailApi.send = original;
    },
  };
}
