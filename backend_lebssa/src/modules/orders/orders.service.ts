// Order Management — logique métier : création des commandes, statuts, historique & suivi,
// réception des mises à jour du livreur. Seul à écrire les commandes et statuts.
import { randomBytes } from "node:crypto";
import { env } from "../../config/env";
import { prisma, type DbClient } from "../../config/database";
import { InvalidOrderStatusError } from "../../errors/domain-errors";
import { Prisma } from "../../generated/prisma/client";
import { ApiError } from "../../utils/api-response";
import { formatMoney, multiplyMoney, sumMoney, type Money } from "../../utils/money";
import type { AuthContext } from "../auth/auth.types";
import { releaseStock } from "../inventory/inventory.service";
import { sendOrderStatusUpdateEmail } from "../notifications/notifications.service";
import type {
  OrderDetailDto,
  OrderStatusValue,
  OrderSummaryDto,
} from "./orders.types";
import type {
  DeliveryUpdateInput,
  DispatchOrderInput,
  UpdateOrderStatusInput,
} from "./orders.validation";

const orderDetailInclude = {
  items: { orderBy: { productName: "asc" } },
  statusHistory: { orderBy: { createdAt: "asc" } },
  deliveryDriver: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.OrderInclude;

type OrderListItem = Prisma.OrderGetPayload<object>;
type OrderRecord = Prisma.OrderGetPayload<{ include: typeof orderDetailInclude }>;

/** Transitions autorisées du statut de commande. */
const ALLOWED_TRANSITIONS: Record<OrderStatusValue, readonly OrderStatusValue[]> = {
  CONFIRMED: ["DISPATCHED", "CANCELLED"],
  DISPATCHED: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

export interface CreateOrderItemInput {
  productId: string;
  variantId: string;
  productName: string;
  productSlug: string;
  variantSize: string;
  variantColor: string;
  unitPrice: Money;
  quantity: number;
}

export interface CreateOrderInput {
  userId: string;
  cartId: string;
  contact: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
  };
  shipping: {
    recipientName: string;
    phone: string;
    line1: string;
    line2?: string | null;
    city: string;
    postalCode?: string | null;
    country: string;
  };
  items: readonly CreateOrderItemInput[];
}

function toOrderSummary(order: OrderListItem): OrderSummaryDto {
  return {
    id: order.id,
    number: order.number,
    status: order.status,
    subtotal: formatMoney(order.subtotal),
    total: formatMoney(order.total),
    currency: order.currency,
    createdAt: order.createdAt.toISOString(),
    deliveredAt: order.deliveredAt?.toISOString() ?? null,
    dispatchedAt: order.dispatchedAt?.toISOString() ?? null,
  };
}

function toOrderDetail(order: OrderRecord): OrderDetailDto {
  return {
    ...toOrderSummary(order),
    deliveryDriver: order.deliveryDriver,
    contactFirstName: order.contactFirstName,
    contactLastName: order.contactLastName,
    contactEmail: order.contactEmail,
    contactPhone: order.contactPhone,
    shippingRecipientName: order.shippingRecipientName,
    shippingPhone: order.shippingPhone,
    shippingLine1: order.shippingLine1,
    shippingLine2: order.shippingLine2,
    shippingCity: order.shippingCity,
    shippingPostalCode: order.shippingPostalCode,
    shippingCountry: order.shippingCountry,
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.productName,
      productSlug: item.productSlug,
      variantSize: item.variantSize,
      variantColor: item.variantColor,
      unitPrice: formatMoney(item.unitPrice),
      quantity: item.quantity,
      lineTotal: formatMoney(item.lineTotal),
    })),
    statusHistory: order.statusHistory.map((entry) => ({
      id: entry.id,
      status: entry.status,
      note: entry.note,
      createdAt: entry.createdAt.toISOString(),
    })),
  };
}

function assertTransition(current: OrderStatusValue, next: OrderStatusValue): void {
  if (!ALLOWED_TRANSITIONS[current].includes(next)) {
    throw new InvalidOrderStatusError(`Cannot change order status from ${current} to ${next}`);
  }
}

/** Identifiant de commande lisible et unique (date + aléa 32 bits). */
function generateOrderNumber(now: Date): string {
  const date = now.toISOString().slice(0, 10).replaceAll("-", "");
  return `LB-${date}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

/**
 * Crée la commande CONFIRMED et sa première entrée d'historique dans la
 * transaction appelante (orchestrée par `cart`). Les montants sont en `Decimal` ;
 * aucun frais de livraison n'est défini dans le design : total = sous-total.
 */
export async function createOrder(
  tx: DbClient,
  input: CreateOrderInput,
): Promise<{ id: string; number: string }> {
  const lines = input.items.map((item) => ({
    ...item,
    lineTotal: multiplyMoney(item.unitPrice, item.quantity),
  }));
  const subtotal = sumMoney(lines.map((line) => line.lineTotal));
  const now = new Date();

  return tx.order.create({
    data: {
      number: generateOrderNumber(now),
      userId: input.userId,
      subtotal,
      total: subtotal,
      currency: "DZD",
      contactFirstName: input.contact.firstName,
      contactLastName: input.contact.lastName,
      contactEmail: input.contact.email,
      contactPhone: input.contact.phone,
      shippingRecipientName: input.shipping.recipientName,
      shippingPhone: input.shipping.phone,
      shippingLine1: input.shipping.line1,
      shippingLine2: input.shipping.line2 ?? null,
      shippingCity: input.shipping.city,
      shippingPostalCode: input.shipping.postalCode ?? null,
      shippingCountry: input.shipping.country,
      cartId: input.cartId,
      items: {
        create: lines.map((line) => ({
          productId: line.productId,
          variantId: line.variantId,
          productName: line.productName,
          productSlug: line.productSlug,
          variantSize: line.variantSize,
          variantColor: line.variantColor,
          unitPrice: line.unitPrice,
          quantity: line.quantity,
          lineTotal: line.lineTotal,
        })),
      },
      statusHistory: { create: { status: "CONFIRMED", note: null } },
    },
    select: { id: true, number: true },
  });
}

/** Prévient le client du nouveau statut ; un échec d'e-mail n'annule pas l'opération. */
async function notifyOrderStatus(order: OrderDetailDto, note: string | null): Promise<void> {
  try {
    await sendOrderStatusUpdateEmail({
      to: order.contactEmail,
      firstName: order.contactFirstName,
      orderNumber: order.number,
      status: order.status,
      ...(note ? { message: note } : {}),
      ordersUrl: `${env.FRONTEND_URL}/account/orders/${order.id}`,
    });
  } catch (error) {
    console.error(
      "[orders] Order status email failed:",
      error instanceof Error ? error.message : error,
    );
  }
}

/** Détail complet d'une commande (sans contrôle d'accès — usage interne ou après vérification). */
export async function getOrderById(id: string): Promise<OrderDetailDto> {
  const order = await prisma.order.findUnique({ where: { id }, include: orderDetailInclude });
  if (!order) {
    throw ApiError.notFound("ORDER_NOT_FOUND", "Order not found");
  }
  return toOrderDetail(order);
}

function isOrderVisibleTo(auth: AuthContext, order: { userId: string; deliveryDriverId: string | null }): boolean {
  if (auth.role === "ADMIN") return true;
  if (auth.role === "DELIVERY_DRIVER" && order.deliveryDriverId === auth.userId) return true;
  return order.userId === auth.userId;
}

/** User : ses commandes ; Delivery Driver : les commandes qui lui sont dispatchées ; Admin : toutes. */
export async function listOrders(auth: AuthContext): Promise<OrderSummaryDto[]> {
  const where =
    auth.role === "ADMIN"
      ? undefined
      : auth.role === "DELIVERY_DRIVER"
        ? { deliveryDriverId: auth.userId }
        : { userId: auth.userId };
  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });
  return orders.map(toOrderSummary);
}

/** Détail d'une commande pour son propriétaire, le livreur assigné ou un Admin (sinon 404, sans fuite d'existence). */
export async function getOrder(auth: AuthContext, id: string): Promise<OrderDetailDto> {
  const order = await prisma.order.findUnique({ where: { id }, include: orderDetailInclude });
  if (!order || !isOrderVisibleTo(auth, order)) {
    throw ApiError.notFound("ORDER_NOT_FOUND", "Order not found");
  }
  return toOrderDetail(order);
}

/** Changement de statut (Admin — orders:manage) ; une annulation rend le stock. */
export async function updateOrderStatus(
  auth: AuthContext,
  id: string,
  input: UpdateOrderStatusInput,
): Promise<OrderDetailDto> {
  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: { select: { variantId: true, quantity: true } } },
  });
  if (!order) {
    throw ApiError.notFound("ORDER_NOT_FOUND", "Order not found");
  }

  assertTransition(order.status, input.status);

  const now = new Date();
  const next = input.status;

  // Transition conditionnelle : deux requêtes concurrentes (ex. deux annulations)
  // ne peuvent pas passer toutes les deux → le stock n'est rendu qu'une fois.
  await prisma.$transaction(async (tx) => {
    const transitioned = await tx.order.updateMany({
      where: { id, status: order.status },
      data: {
        status: next,
        ...(next === "DISPATCHED" && order.dispatchedAt === null ? { dispatchedAt: now } : {}),
        ...(next === "DELIVERED" ? { deliveredAt: now } : {}),
        ...(next === "CANCELLED" ? { cancelledAt: now } : {}),
      },
    });
    if (transitioned.count !== 1) {
      throw new InvalidOrderStatusError("Order status changed concurrently");
    }
    await tx.orderStatusHistory.create({
      data: { orderId: id, status: next, note: input.note ?? null, changedBy: auth.userId },
    });
    if (next === "CANCELLED") {
      const lines = order.items.flatMap((item) =>
        item.variantId ? [{ variantId: item.variantId, quantity: item.quantity }] : [],
      );
      await releaseStock(tx, lines);
    }
  });

  const updated = await getOrderById(id);
  await notifyOrderStatus(updated, input.note ?? null);
  return updated;
}

/** Dispatch au Delivery Driver (Admin — orders:manage) : CONFIRMED → DISPATCHED. */
export async function dispatchOrder(
  auth: AuthContext,
  id: string,
  input: DispatchOrderInput,
): Promise<OrderDetailDto> {
  const [order, driver] = await Promise.all([
    prisma.order.findUnique({ where: { id }, select: { id: true, status: true } }),
    prisma.user.findUnique({
      where: { id: input.deliveryDriverId },
      select: { id: true, role: true, deactivatedAt: true },
    }),
  ]);

  if (!order) {
    throw ApiError.notFound("ORDER_NOT_FOUND", "Order not found");
  }
  if (!driver || driver.role !== "DELIVERY_DRIVER" || driver.deactivatedAt !== null) {
    throw ApiError.badRequest("INVALID_DELIVERY_DRIVER", "Delivery driver not found");
  }
  if (order.status !== "CONFIRMED") {
    throw new InvalidOrderStatusError("Only a confirmed order can be dispatched");
  }

  await prisma.$transaction(async (tx) => {
    const transitioned = await tx.order.updateMany({
      where: { id, status: "CONFIRMED" },
      data: { status: "DISPATCHED", deliveryDriverId: driver.id, dispatchedAt: new Date() },
    });
    if (transitioned.count !== 1) {
      throw new InvalidOrderStatusError("Only a confirmed order can be dispatched");
    }
    await tx.orderStatusHistory.create({
      data: { orderId: id, status: "DISPATCHED", note: null, changedBy: auth.userId },
    });
  });

  const updated = await getOrderById(id);
  await notifyOrderStatus(updated, null);
  return updated;
}

/** Remise du colis par le livreur assigné : DISPATCHED → DELIVERED. */
export async function markOrderDelivered(
  auth: AuthContext,
  id: string,
  input: DeliveryUpdateInput,
): Promise<OrderDetailDto> {
  const order = await prisma.order.findUnique({
    where: { id },
    select: { id: true, status: true, deliveryDriverId: true },
  });
  if (!order) {
    throw ApiError.notFound("ORDER_NOT_FOUND", "Order not found");
  }
  if (auth.role !== "ADMIN" && order.deliveryDriverId !== auth.userId) {
    throw ApiError.forbidden("FORBIDDEN", "Order is not assigned to you");
  }
  if (order.status !== "DISPATCHED") {
    throw new InvalidOrderStatusError("Only a dispatched order can be marked as delivered");
  }

  await prisma.$transaction(async (tx) => {
    const transitioned = await tx.order.updateMany({
      where: {
        id,
        status: "DISPATCHED",
        ...(auth.role !== "ADMIN" ? { deliveryDriverId: auth.userId } : {}),
      },
      data: { status: "DELIVERED", deliveredAt: new Date() },
    });
    if (transitioned.count !== 1) {
      throw new InvalidOrderStatusError("Only a dispatched order can be marked as delivered");
    }
    await tx.orderStatusHistory.create({
      data: { orderId: id, status: "DELIVERED", note: input.note ?? null, changedBy: auth.userId },
    });
  });

  const updated = await getOrderById(id);
  await notifyOrderStatus(updated, input.note ?? null);
  return updated;
}
