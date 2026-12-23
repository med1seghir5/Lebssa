import { z } from "zod";
import type { OrderDeliveryDriver, OrderDetail, OrderSummary } from "@/types/orders";

const ORDER_STATUSES = ["CONFIRMED", "DISPATCHED", "DELIVERED", "CANCELLED"] as const;

/** Montant décimal sérialisé en chaîne par l'API (« 199.90 ») ; nombre toléré. */
const money = z
  .union([z.string(), z.number()])
  .transform((value) => String(value))
  .catch("0.00");

const status = z.enum(ORDER_STATUSES).catch("CONFIRMED");
const text = z.string().catch("");
const nullableText = z
  .union([z.string(), z.null()])
  .transform((value) => value)
  .catch(null);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const orderSummarySchema = z.object({
  id: text,
  number: text,
  status,
  subtotal: money,
  total: money,
  currency: z.string().catch("DZD"),
  createdAt: text,
  deliveredAt: nullableText,
  dispatchedAt: nullableText,
});

const orderItemSchema = z
  .object({
    id: text,
    productId: nullableText,
    productName: text,
    productSlug: text,
    variantSize: text,
    variantColor: text,
    unitPrice: money,
    quantity: z.number().catch(1),
    lineTotal: z
      .union([z.string(), z.number()])
      .transform((value) => String(value))
      .optional(),
  })
  .transform((item) => ({
    ...item,
    lineTotal: item.lineTotal ?? (Number(item.unitPrice) * item.quantity).toFixed(2),
  }));

const orderStatusEntrySchema = z.object({
  id: text,
  status,
  note: nullableText,
  createdAt: text,
});

const orderDeliveryDriverSchema = z
  .object({ id: text, firstName: text, lastName: text })
  .nullable()
  .catch(null);

const orderDetailSchema = orderSummarySchema.extend({
  deliveryDriver: orderDeliveryDriverSchema.default(null),
  contactFirstName: text,
  contactLastName: text,
  contactEmail: text,
  contactPhone: text,
  shippingRecipientName: text,
  shippingPhone: text,
  shippingLine1: text,
  shippingLine2: nullableText,
  shippingCity: text,
  shippingPostalCode: nullableText,
  shippingCountry: text,
  items: z.array(orderItemSchema).catch([]),
  statusHistory: z.array(orderStatusEntrySchema).catch([]),
});

/** `GET /api/orders` : tableau, page paginée (`items`) ou enveloppe (`orders`). */
export function parseOrderList(payload: unknown): OrderSummary[] {
  const raw = Array.isArray(payload)
    ? payload
    : isRecord(payload)
      ? (payload.items ?? payload.orders ?? [])
      : [];

  const parsed = z.array(orderSummarySchema).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

const deliveryDriverOptionSchema = z.object({
  id: text,
  firstName: text,
  lastName: text,
});

/** `GET /api/users?role=DELIVERY_DRIVER` : page paginée (`items`) ou tableau. */
export function parseDeliveryDriverList(payload: unknown): OrderDeliveryDriver[] {
  const raw = Array.isArray(payload)
    ? payload
    : isRecord(payload) && Array.isArray(payload.items)
      ? payload.items
      : [];
  const parsed = z.array(deliveryDriverOptionSchema).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

/** `GET /api/orders/:id` : détail direct ou enveloppé (`{ order }`). */
export function parseOrderDetail(payload: unknown): OrderDetail {
  const candidate = isRecord(payload) && isRecord(payload.order) ? payload.order : payload;
  return orderDetailSchema.parse(candidate);
}
