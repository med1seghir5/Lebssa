import assert from "node:assert/strict";
import { test } from "node:test";
import { env } from "../../src/config/env";
import { resend } from "../../src/integrations/resend";
import {
  EmailDeliveryError,
  sendEmail,
  sendOrderConfirmationEmail,
  sendOrderStatusUpdateEmail,
  sendPasswordResetEmail,
} from "../../src/modules/notifications/notifications.service";
import {
  renderOrderConfirmationEmail,
  renderOrderStatusUpdateEmail,
  renderPasswordResetEmail,
} from "../../src/modules/notifications/notifications.templates";
import type {
  OrderConfirmationEmailInput,
  OrderStatusUpdateEmailInput,
  OrderStatusValue,
  PasswordResetEmailInput,
} from "../../src/modules/notifications/notifications.types";
import { captureResendEmails } from "../setup/resend";
import "../setup/env";

const passwordResetInput: PasswordResetEmailInput = {
  to: "amina@example.com",
  firstName: "Amina",
  resetUrl: "http://localhost:3000/reset-password?token=abc123",
  expiresInMinutes: 30,
};

const orderInput: OrderConfirmationEmailInput = {
  to: "amina@example.com",
  firstName: "Amina",
  orderNumber: "LB-2026-0001",
  items: [
    {
      productName: "Chemise Élégante",
      variantSize: "M",
      variantColor: "Noir",
      quantity: 2,
      unitPrice: "199.90",
      lineTotal: "399.80",
    },
    {
      productName: "Veste en laine",
      variantSize: "L",
      variantColor: "Camel",
      quantity: 1,
      unitPrice: "100.00",
      lineTotal: "100.00",
    },
  ],
  subtotal: "499.80",
  total: "499.80",
  currency: "MAD",
  shippingAddress: {
    recipientName: "Amina Benali",
    line1: "12 Rue Atlas",
    city: "Casablanca",
    country: "MA",
  },
  ordersUrl: "http://localhost:3000/account/orders",
};

const statusInput: OrderStatusUpdateEmailInput = {
  to: "amina@example.com",
  firstName: "Amina",
  orderNumber: "LB-2026-0001",
  status: "DISPATCHED",
  ordersUrl: "http://localhost:3000/account/orders",
};

type FakeSendResult = {
  data: { id: string } | null;
  error: { name: string; message: string } | null;
};
type FakeSend = (
  payload: Record<string, unknown>,
  options?: Record<string, unknown>,
) => Promise<FakeSendResult>;

function installFakeSend(handler: FakeSend): {
  calls: Array<{ payload: Record<string, unknown>; options?: Record<string, unknown> }>;
  restore: () => void;
} {
  const emailApi = resend.emails as unknown as { send: FakeSend };
  const original = emailApi.send;
  const calls: Array<{ payload: Record<string, unknown>; options?: Record<string, unknown> }> = [];

  emailApi.send = async (payload, options) => {
    calls.push({ payload, options });
    return handler(payload, options);
  };

  return {
    calls,
    restore: () => {
      emailApi.send = original;
    },
  };
}

// --- Templates (fonctions pures) ---

test("renderPasswordResetEmail keeps subject, plain text and HTML content", () => {
  const rendered = renderPasswordResetEmail(passwordResetInput);

  assert.equal(rendered.subject, "Reset your Lebassti password");
  assert.match(rendered.text, /^Hello Amina,/);
  assert.ok(rendered.text.includes(`Open this link to choose a new password: ${passwordResetInput.resetUrl}`));
  assert.ok(rendered.text.includes("This link expires in 30 minutes"));
  assert.ok(rendered.html.includes(`href="${passwordResetInput.resetUrl}"`));
  assert.ok(rendered.html.includes("Hello Amina,"));
  assert.doesNotMatch(rendered.html, /undefined/);
});

test("renderOrderConfirmationEmail includes items, totals, address and 2-day delivery promise", () => {
  const input: OrderConfirmationEmailInput = {
    ...orderInput,
    shippingAddress: { ...orderInput.shippingAddress, line2: "Appartement 4", postalCode: "20000" },
  };
  const rendered = renderOrderConfirmationEmail(input);

  assert.equal(rendered.subject, "Your Lebassti order LB-2026-0001 is confirmed");
  assert.ok(rendered.text.includes("Hello Amina,"));
  assert.ok(rendered.text.includes("within 2 days"));
  assert.ok(rendered.text.includes("- Chemise Élégante (M, Noir) x2 — 399.80 MAD"));
  assert.ok(rendered.text.includes("- Veste en laine (L, Camel) x1 — 100.00 MAD"));
  assert.ok(rendered.text.includes("Subtotal: 499.80 MAD"));
  assert.ok(rendered.text.includes("Total: 499.80 MAD"));
  assert.ok(rendered.text.includes("12 Rue Atlas"));
  assert.ok(rendered.text.includes("Appartement 4"));
  assert.ok(rendered.text.includes("Casablanca 20000"));
  assert.ok(rendered.text.includes("MA"));
  assert.ok(rendered.text.includes(`Track your order: ${input.ordersUrl}`));

  assert.ok(rendered.html.includes("<strong>You will receive your order within 2 days.</strong>"));
  assert.ok(rendered.html.includes("Chemise Élégante"));
  assert.ok(rendered.html.includes("×2"));
  assert.ok(rendered.html.includes("Appartement 4"));
  assert.ok(rendered.html.includes("Casablanca 20000"));
  assert.ok(rendered.html.includes(`href="${input.ordersUrl}"`));
  assert.doesNotMatch(rendered.html, /undefined/);
});

test("renderOrderConfirmationEmail omits the optional address lines when absent", () => {
  const rendered = renderOrderConfirmationEmail(orderInput);

  assert.ok(rendered.text.includes("\nCasablanca\n"));
  assert.doesNotMatch(rendered.text, /undefined/);
  assert.doesNotMatch(rendered.html, /undefined/);
  assert.ok(!rendered.text.includes("null"));
});

test("renderOrderStatusUpdateEmail uses readable labels for every status", () => {
  const expectations: Record<OrderStatusValue, string> = {
    CONFIRMED: "confirmed",
    DISPATCHED: "dispatched for delivery",
    DELIVERED: "delivered",
    CANCELLED: "cancelled",
  };

  for (const [status, label] of Object.entries(expectations) as Array<[OrderStatusValue, string]>) {
    const rendered = renderOrderStatusUpdateEmail({ ...statusInput, status });

    assert.equal(rendered.subject, `Your Lebassti order LB-2026-0001 is ${label}`);
    assert.ok(rendered.text.includes(`is now: ${label}.`));
    assert.ok(rendered.html.includes(`<strong>${label}</strong>`));
  }
});

test("renderOrderStatusUpdateEmail includes the optional message only when provided", () => {
  const withoutMessage = renderOrderStatusUpdateEmail(statusInput);
  assert.doesNotMatch(withoutMessage.text, /undefined/);
  assert.doesNotMatch(withoutMessage.html, /undefined/);

  const withMessage = renderOrderStatusUpdateEmail({
    ...statusInput,
    message: "Your parcel will arrive before 6 pm.",
  });
  assert.ok(withMessage.text.includes("Your parcel will arrive before 6 pm."));
  assert.ok(withMessage.html.includes("<p>Your parcel will arrive before 6 pm.</p>"));
});

test("templates escape every dynamic field in HTML output", () => {
  const payload = `<script>alert("x")</script> & Cie`;

  const reset = renderPasswordResetEmail({ ...passwordResetInput, firstName: payload });
  assert.ok(!reset.html.includes("<script>"));
  assert.ok(reset.html.includes("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; Cie"));

  const order = renderOrderConfirmationEmail({
    ...orderInput,
    firstName: payload,
    items: [
      {
        productName: payload,
        variantSize: "<b>M</b>",
        variantColor: "'Noir'",
        quantity: 1,
        unitPrice: "1.00",
        lineTotal: "1.00",
      },
    ],
    shippingAddress: {
      recipientName: payload,
      line1: "<svg onload=1>",
      city: "Rabat",
      country: "MA",
    },
  });
  assert.ok(!order.html.includes("<script>"));
  assert.ok(!order.html.includes("<b>M</b>"));
  assert.ok(!order.html.includes("<svg"));
  assert.ok(order.html.includes("&lt;svg onload=1&gt;"));
  assert.ok(order.html.includes("&#39;Noir&#39;"));

  const status = renderOrderStatusUpdateEmail({
    ...statusInput,
    message: "<a href=\"javascript:alert(1)\">click</a>",
  });
  assert.ok(!status.html.includes("<a href=\"javascript:"));
  assert.ok(status.html.includes("&lt;a href=&quot;javascript:alert(1)&quot;&gt;click&lt;/a&gt;"));
});

// --- Service d'envoi ---

test("sendPasswordResetEmail sends the rendered email from the configured sender", async (t) => {
  const capture = captureResendEmails();
  t.after(() => capture.restore());

  await sendPasswordResetEmail(passwordResetInput);

  assert.equal(capture.sent.length, 1);
  const email = capture.sent[0];
  assert.ok(email);
  assert.equal(email.from, env.RESEND_FROM_EMAIL);
  assert.equal(email.to, "amina@example.com");
  assert.equal(email.subject, "Reset your Lebassti password");
  assert.equal(typeof email.text, "string");
  assert.equal(typeof email.html, "string");
  assert.ok(String(email.html).includes(passwordResetInput.resetUrl));
});

test("an invalid recipient is rejected before Resend is called", async (t) => {
  const capture = captureResendEmails();
  t.after(() => capture.restore());

  await assert.rejects(
    sendPasswordResetEmail({ ...passwordResetInput, to: "not-an-email" }),
    (error: unknown) =>
      error instanceof EmailDeliveryError && error.message === "Invalid email recipient",
  );
  await assert.rejects(
    sendEmail(renderPasswordResetEmail(passwordResetInput), { to: "   ", template: "password-reset" }),
    EmailDeliveryError,
  );

  assert.equal(capture.sent.length, 0);
});

test("sendOrderConfirmationEmail and sendOrderStatusUpdateEmail render and send", async (t) => {
  const capture = captureResendEmails();
  t.after(() => capture.restore());

  await sendOrderConfirmationEmail(orderInput);
  await sendOrderStatusUpdateEmail(statusInput);

  assert.equal(capture.sent.length, 2);
  const confirmation = capture.sent[0];
  const status = capture.sent[1];
  assert.ok(confirmation);
  assert.ok(status);
  assert.equal(confirmation.subject, "Your Lebassti order LB-2026-0001 is confirmed");
  assert.ok(String(confirmation.text).includes("within 2 days"));
  assert.equal(status.subject, "Your Lebassti order LB-2026-0001 is dispatched for delivery");
  assert.equal(status.to, "amina@example.com");
  assert.equal(status.from, env.RESEND_FROM_EMAIL);
});

test("a transient Resend error is retried with the same idempotency key", async (t) => {
  let attempts = 0;
  const fake = installFakeSend(async () => {
    attempts += 1;
    if (attempts === 1) {
      return { data: null, error: { name: "rate_limit_exceeded", message: "Too many requests" } };
    }
    return { data: { id: "email-1" }, error: null };
  });
  t.after(() => fake.restore());

  await sendOrderConfirmationEmail(orderInput);

  assert.equal(fake.calls.length, 2);
  for (const call of fake.calls) {
    assert.equal(call.options?.idempotencyKey, "order-confirmation:LB-2026-0001");
    assert.equal(call.payload.to, "amina@example.com");
  }
});

test("a permanent Resend error is not retried", async (t) => {
  const fake = installFakeSend(async () => ({
    data: null,
    error: { name: "validation_error", message: "Invalid `from` field" },
  }));
  t.after(() => fake.restore());

  await assert.rejects(sendOrderConfirmationEmail(orderInput), (error: unknown) => {
    assert.ok(error instanceof EmailDeliveryError);
    assert.equal(error.message, "Email delivery failed");
    assert.ok(!error.message.includes("amina@example.com"));
    return true;
  });

  assert.equal(fake.calls.length, 1);
});

test("persistent transient errors stop after 3 attempts without leaking the recipient", async (t) => {
  const fake = installFakeSend(async () => ({
    data: null,
    error: { name: "internal_server_error", message: "Something went wrong" },
  }));
  t.after(() => fake.restore());

  await assert.rejects(sendOrderStatusUpdateEmail(statusInput), (error: unknown) => {
    assert.ok(error instanceof EmailDeliveryError);
    assert.equal(error.message, "Email delivery failed");
    assert.ok(!error.message.includes("amina@example.com"));
    assert.ok(!error.message.includes("Something went wrong"));
    return true;
  });

  assert.equal(fake.calls.length, 3);
  assert.deepEqual(
    fake.calls.map((call) => call.options?.idempotencyKey),
    [
      "order-status:LB-2026-0001:DISPATCHED",
      "order-status:LB-2026-0001:DISPATCHED",
      "order-status:LB-2026-0001:DISPATCHED",
    ],
  );
});

test("an exception thrown by the SDK is retried as a transient failure", async (t) => {
  let attempts = 0;
  const fake = installFakeSend(async () => {
    attempts += 1;
    if (attempts === 1) {
      throw new Error("socket hang up");
    }
    return { data: { id: "email-2" }, error: null };
  });
  t.after(() => fake.restore());

  await sendPasswordResetEmail(passwordResetInput);

  assert.equal(fake.calls.length, 2);
  const keys = fake.calls.map((call) => call.options?.idempotencyKey);
  assert.equal(keys[0], keys[1]);
  assert.ok(String(keys[0]).startsWith("password-reset:"));
  assert.ok(!String(keys[0]).includes("abc123"));
});

test("idempotency keys are deterministic per order, status and reset link", async (t) => {
  const fake = installFakeSend(async () => ({ data: { id: "email-3" }, error: null }));
  t.after(() => fake.restore());

  await sendOrderStatusUpdateEmail(statusInput);
  await sendOrderStatusUpdateEmail(statusInput);
  await sendOrderStatusUpdateEmail({ ...statusInput, status: "DELIVERED" });

  assert.deepEqual(
    fake.calls.map((call) => call.options?.idempotencyKey),
    [
      "order-status:LB-2026-0001:DISPATCHED",
      "order-status:LB-2026-0001:DISPATCHED",
      "order-status:LB-2026-0001:DELIVERED",
    ],
  );
});
