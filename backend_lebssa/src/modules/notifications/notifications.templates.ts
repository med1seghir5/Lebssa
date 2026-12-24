// Notification — rendu des e-mails transactionnels (sujet, texte, HTML) à partir
// d'une donnée typée. Fonctions pures, sans I/O ; tout contenu dynamique est échappé.
import type {
  OrderConfirmationEmailInput,
  OrderStatusUpdateEmailInput,
  OrderStatusValue,
  PasswordResetEmailInput,
  RenderedEmail,
} from "./notifications.types";

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Enveloppe HTML minimale et cohérente (titre, corps, pied de page discret). */
function wrapLayout(title: string, bodyHtml: string): string {
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    `<title>${escapeHtml(title)}</title>`,
    "</head>",
    '<body style="font-family: Arial, Helvetica, sans-serif; color: #1f2937; line-height: 1.5;">',
    bodyHtml,
    '<p style="color: #6b7280; font-size: 12px;">Lebassti — transactional email.</p>',
    "</body>",
    "</html>",
  ].join("");
}

export function renderPasswordResetEmail(input: PasswordResetEmailInput): RenderedEmail {
  const subject = "Reset your Lebassti password";
  const text = [
    `Hello ${input.firstName},`,
    "",
    "We received a request to reset the password for your Lebassti account.",
    `Open this link to choose a new password: ${input.resetUrl}`,
    "",
    `This link expires in ${input.expiresInMinutes} minutes and can only be used once.`,
    "If you did not request a password reset, you can ignore this email.",
  ].join("\n");

  const html = wrapLayout(
    subject,
    [
      `<p>Hello ${escapeHtml(input.firstName)},</p>`,
      "<p>We received a request to reset the password for your Lebassti account.</p>",
      `<p><a href="${escapeHtml(input.resetUrl)}">Choose a new password</a></p>`,
      `<p>This link expires in ${input.expiresInMinutes} minutes and can only be used once.</p>`,
      "<p>If you did not request a password reset, you can ignore this email.</p>",
    ].join(""),
  );

  return { subject, text, html };
}

function formatCityLine(city: string, postalCode?: string): string {
  return postalCode ? `${city} ${postalCode}` : city;
}

export function renderOrderConfirmationEmail(input: OrderConfirmationEmailInput): RenderedEmail {
  const subject = `Your Lebassti order ${input.orderNumber} is confirmed`;

  const itemTextLines = input.items.map(
    (item) =>
      `- ${item.productName} (${item.variantSize}, ${item.variantColor}) x${item.quantity} — ${item.lineTotal} ${input.currency}`,
  );

  const addressLines = [
    input.shippingAddress.recipientName,
    input.shippingAddress.line1,
    ...(input.shippingAddress.line2 ? [input.shippingAddress.line2] : []),
    formatCityLine(input.shippingAddress.city, input.shippingAddress.postalCode),
    input.shippingAddress.country,
  ];

  const text = [
    `Hello ${input.firstName},`,
    "",
    `Thank you for your order ${input.orderNumber}. It is confirmed.`,
    "You will receive your order within 2 days.",
    "",
    "Items:",
    ...itemTextLines,
    "",
    `Subtotal: ${input.subtotal} ${input.currency}`,
    `Total: ${input.total} ${input.currency}`,
    "",
    "Delivery address:",
    ...addressLines,
    "",
    `Track your order: ${input.ordersUrl}`,
  ].join("\n");

  const itemHtml = input.items
    .map(
      (item) =>
        `<li>${escapeHtml(item.productName)} (${escapeHtml(item.variantSize)}, ${escapeHtml(item.variantColor)}) ×${item.quantity} — ${escapeHtml(item.lineTotal)} ${escapeHtml(input.currency)}</li>`,
    )
    .join("");

  const html = wrapLayout(
    subject,
    [
      `<p>Hello ${escapeHtml(input.firstName)},</p>`,
      `<p>Thank you for your order ${escapeHtml(input.orderNumber)}. It is confirmed.</p>`,
      "<p><strong>You will receive your order within 2 days.</strong></p>",
      `<ul>${itemHtml}</ul>`,
      `<p>Subtotal: ${escapeHtml(input.subtotal)} ${escapeHtml(input.currency)}<br>Total: <strong>${escapeHtml(input.total)} ${escapeHtml(input.currency)}</strong></p>`,
      `<p>Delivery address:<br>${addressLines.map((line) => escapeHtml(line)).join("<br>")}</p>`,
      `<p><a href="${escapeHtml(input.ordersUrl)}">Track your order</a></p>`,
    ].join(""),
  );

  return { subject, text, html };
}

const ORDER_STATUS_LABELS: Record<OrderStatusValue, string> = {
  CONFIRMED: "confirmed",
  DISPATCHED: "dispatched for delivery",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
};

export function renderOrderStatusUpdateEmail(input: OrderStatusUpdateEmailInput): RenderedEmail {
  const label = ORDER_STATUS_LABELS[input.status];
  const subject = `Your Lebassti order ${input.orderNumber} is ${label}`;

  const text = [
    `Hello ${input.firstName},`,
    "",
    `The status of your order ${input.orderNumber} is now: ${label}.`,
    ...(input.message ? ["", input.message] : []),
    "",
    `View your order: ${input.ordersUrl}`,
  ].join("\n");

  const html = wrapLayout(
    subject,
    [
      `<p>Hello ${escapeHtml(input.firstName)},</p>`,
      `<p>The status of your order ${escapeHtml(input.orderNumber)} is now: <strong>${escapeHtml(label)}</strong>.</p>`,
      ...(input.message ? [`<p>${escapeHtml(input.message)}</p>`] : []),
      `<p><a href="${escapeHtml(input.ordersUrl)}">View your order</a></p>`,
    ].join(""),
  );

  return { subject, text, html };
}
