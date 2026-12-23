// Cart & Checkout — logique métier : panier, quantités, orchestration du checkout
// (confirmation → orders → inventory → notifications, dans cet ordre).
import { randomBytes } from "node:crypto";
import { env } from "../../config/env";
import { prisma } from "../../config/database";
import { InsufficientStockError } from "../../errors/domain-errors";
import { Prisma } from "../../generated/prisma/client";
import { ApiError } from "../../utils/api-response";
import { formatMoney, multiplyMoney, sumMoney } from "../../utils/money";
import { reserveStock } from "../inventory/inventory.service";
import { sendOrderConfirmationEmail } from "../notifications/notifications.service";
import { createOrder, getOrderById } from "../orders/orders.service";
import type { OrderDetailDto } from "../orders/orders.types";
import type {
  CartDto,
  CartItemDto,
  CartOwner,
  CartResult,
} from "./cart.types";
import type {
  AddCartItemInput,
  CheckoutInput,
  UpdateCartItemInput,
} from "./cart.validation";

const imageSelect = { id: true, url: true, alt: true, position: true } as const;

const cartInclude = {
  items: {
    orderBy: { createdAt: "asc" },
    include: {
      variant: {
        include: {
          product: {
            include: { images: { orderBy: { position: "asc" }, select: imageSelect } },
          },
        },
      },
    },
  },
} satisfies Prisma.CartInclude;

type CartRecord = Prisma.CartGetPayload<{ include: typeof cartInclude }>;

const EMPTY_CART: CartDto = { id: null, items: [], subtotal: "0.00" };

function toCartItemDto(item: CartRecord["items"][number]): CartItemDto {
  const { variant } = item;
  return {
    id: item.id,
    quantity: item.quantity,
    variantId: item.variantId,
    variant: {
      id: variant.id,
      size: variant.size,
      color: variant.color,
      stock: variant.stock,
      isActive: variant.isActive,
      product: {
        id: variant.product.id,
        name: variant.product.name,
        slug: variant.product.slug,
        price: formatMoney(variant.product.price),
        images: variant.product.images,
      },
    },
  };
}

function toCartDto(cart: CartRecord): CartDto {
  const subtotal = sumMoney(
    cart.items.map((item) => multiplyMoney(item.variant.product.price, item.quantity)),
  );
  return {
    id: cart.id,
    items: cart.items.map(toCartItemDto),
    subtotal: formatMoney(subtotal),
  };
}

async function readCartDto(cartId: string): Promise<CartDto> {
  const cart = await prisma.cart.findUniqueOrThrow({
    where: { id: cartId },
    include: cartInclude,
  });
  return toCartDto(cart);
}

/**
 * Fusionne le panier invité dans le panier du compte connecté (quantités
 * additionnées par variante) puis supprime le panier invité.
 */
async function mergeGuestCart(userId: string, guestToken: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const guestCart = await tx.cart.findUnique({
      where: { guestToken },
      include: { items: true },
    });
    if (!guestCart || guestCart.userId !== null) {
      return;
    }

    const userCart = await tx.cart.findUnique({
      where: { userId },
      include: { items: true },
    });

    if (!userCart) {
      await tx.cart.update({
        where: { id: guestCart.id },
        data: { userId, guestToken: null },
      });
      return;
    }

    for (const item of guestCart.items) {
      const existing = userCart.items.find(
        (candidate) => candidate.variantId === item.variantId,
      );
      if (existing) {
        await tx.cartItem.update({
          where: { id: existing.id },
          data: { quantity: existing.quantity + item.quantity },
        });
      } else {
        await tx.cartItem.create({
          data: { cartId: userCart.id, variantId: item.variantId, quantity: item.quantity },
        });
      }
    }
    await tx.cart.delete({ where: { id: guestCart.id } });
  });
}

/** Résout le panier de la requête (fusion invité → compte si connecté). */
export async function getCart(owner: CartOwner): Promise<CartResult> {
  if (owner.userId) {
    if (owner.guestToken) {
      await mergeGuestCart(owner.userId, owner.guestToken);
    }
    const cart =
      (await prisma.cart.findUnique({ where: { userId: owner.userId }, include: cartInclude })) ??
      (await prisma.cart.create({ data: { userId: owner.userId }, include: cartInclude }));
    return {
      cart: toCartDto(cart),
      ...(owner.guestToken ? { clearGuestCookie: true } : {}),
    };
  }

  const cart = owner.guestToken
    ? await prisma.cart.findUnique({
        where: { guestToken: owner.guestToken },
        include: cartInclude,
      })
    : null;
  return { cart: cart ? toCartDto(cart) : EMPTY_CART };
}

/** Retourne l'identifiant du panier à muter, en le créant si besoin (jeton invité éventuel). */
async function ensureCart(
  owner: CartOwner,
): Promise<{ cartId: string; guestToken?: string; clearGuestCookie?: boolean }> {
  if (owner.userId) {
    if (owner.guestToken) {
      await mergeGuestCart(owner.userId, owner.guestToken);
    }
    const cart = await prisma.cart.upsert({
      where: { userId: owner.userId },
      update: {},
      create: { userId: owner.userId },
      select: { id: true },
    });
    return { cartId: cart.id, ...(owner.guestToken ? { clearGuestCookie: true } : {}) };
  }

  if (owner.guestToken) {
    const existing = await prisma.cart.findUnique({
      where: { guestToken: owner.guestToken },
      select: { id: true },
    });
    if (existing) {
      return { cartId: existing.id };
    }
  }

  const token = owner.guestToken ?? randomBytes(32).toString("hex");
  const cart = await prisma.cart.create({ data: { guestToken: token }, select: { id: true } });
  return { cartId: cart.id, ...(owner.guestToken ? {} : { guestToken: token }) };
}

export async function addItem(owner: CartOwner, input: AddCartItemInput): Promise<CartResult> {
  const variant = await prisma.productVariant.findUnique({
    where: { id: input.variantId },
    include: { product: { select: { status: true } } },
  });
  if (!variant || !variant.isActive) {
    throw ApiError.notFound("VARIANT_NOT_FOUND", "Product variant not found");
  }
  if (variant.product.status !== "PUBLISHED") {
    throw ApiError.conflict("PRODUCT_UNAVAILABLE", "Product is not available");
  }

  const target = await ensureCart(owner);

  const existing = await prisma.cartItem.findUnique({
    where: { cartId_variantId: { cartId: target.cartId, variantId: variant.id } },
    select: { id: true, quantity: true },
  });
  const nextQuantity = (existing?.quantity ?? 0) + input.quantity;
  if (nextQuantity > variant.stock) {
    throw new InsufficientStockError([
      { variantId: variant.id, available: variant.stock, requested: nextQuantity },
    ]);
  }

  if (existing) {
    await prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity: nextQuantity },
    });
  } else {
    await prisma.cartItem.create({
      data: { cartId: target.cartId, variantId: variant.id, quantity: input.quantity },
    });
  }

  return {
    cart: await readCartDto(target.cartId),
    ...(target.guestToken ? { guestToken: target.guestToken } : {}),
    ...(target.clearGuestCookie ? { clearGuestCookie: true } : {}),
  };
}

export async function updateItem(
  owner: CartOwner,
  itemId: string,
  input: UpdateCartItemInput,
): Promise<CartResult> {
  const cart = await findOwnerCart(owner);
  const item = cart?.items.find((candidate) => candidate.id === itemId);
  if (!cart || !item) {
    throw ApiError.notFound("CART_ITEM_NOT_FOUND", "Cart item not found");
  }

  if (
    !item.variant.isActive ||
    item.variant.product.status !== "PUBLISHED" ||
    input.quantity > item.variant.stock
  ) {
    throw new InsufficientStockError([
      {
        variantId: item.variantId,
        available: item.variant.isActive ? item.variant.stock : 0,
        requested: input.quantity,
      },
    ]);
  }

  await prisma.cartItem.update({ where: { id: item.id }, data: { quantity: input.quantity } });
  return { cart: await readCartDto(cart.id) };
}

export async function removeItem(owner: CartOwner, itemId: string): Promise<CartResult> {
  const cart = await findOwnerCart(owner);
  if (!cart) {
    throw ApiError.notFound("CART_ITEM_NOT_FOUND", "Cart item not found");
  }

  const result = await prisma.cartItem.deleteMany({
    where: { id: itemId, cartId: cart.id },
  });
  if (result.count === 0) {
    throw ApiError.notFound("CART_ITEM_NOT_FOUND", "Cart item not found");
  }
  return { cart: await readCartDto(cart.id) };
}

async function findOwnerCart(owner: CartOwner): Promise<CartRecord | null> {
  if (owner.userId) {
    return prisma.cart.findUnique({ where: { userId: owner.userId }, include: cartInclude });
  }
  if (owner.guestToken) {
    return prisma.cart.findUnique({
      where: { guestToken: owner.guestToken },
      include: cartInclude,
    });
  }
  return null;
}

async function notifyOrderConfirmation(order: OrderDetailDto): Promise<void> {
  try {
    await sendOrderConfirmationEmail({
      to: order.contactEmail,
      firstName: order.contactFirstName,
      orderNumber: order.number,
      items: order.items.map((item) => ({
        productName: item.productName,
        variantSize: item.variantSize,
        variantColor: item.variantColor,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
      })),
      subtotal: order.subtotal,
      total: order.total,
      currency: order.currency,
      shippingAddress: {
        recipientName: order.shippingRecipientName,
        line1: order.shippingLine1,
        line2: order.shippingLine2 ?? undefined,
        city: order.shippingCity,
        postalCode: order.shippingPostalCode ?? undefined,
        country: order.shippingCountry,
      },
      ordersUrl: `${env.FRONTEND_URL}/account/orders/${order.id}`,
    });
  } catch (error) {
    // La commande est confirmée : un échec d'e-mail ne l'annule pas (déjà journalisé).
    console.error(
      "[cart] Order confirmation email failed:",
      error instanceof Error ? error.message : error,
    );
  }
}

/**
 * Confirme la commande du panier du compte connecté : dans une transaction,
 * réserve le stock (`inventory`), écrit la commande (`orders`) puis vide le
 * panier ; hors transaction, déclenche l'e-mail de confirmation (`notifications`).
 */
export async function checkout(owner: CartOwner, input: CheckoutInput): Promise<OrderDetailDto> {
  if (!owner.userId) {
    throw ApiError.unauthorized("AUTH_REQUIRED", "Authentication required");
  }
  const userId = owner.userId;

  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: cartInclude,
  });
  if (!cart || cart.items.length === 0) {
    throw ApiError.badRequest("CART_EMPTY", "Your cart is empty");
  }

  for (const item of cart.items) {
    if (!item.variant.isActive || item.variant.product.status !== "PUBLISHED") {
      throw ApiError.conflict("PRODUCT_UNAVAILABLE", "A product in your cart is no longer available", {
        itemId: item.id,
        productId: item.variant.product.id,
      });
    }
    if (item.quantity > item.variant.stock) {
      throw new InsufficientStockError([
        { itemId: item.id, variantId: item.variantId, available: item.variant.stock },
      ]);
    }
  }

  const orderId = await prisma.$transaction(async (tx) => {
    // Suppression gardée en tête de transaction : un double envoi du checkout
    // ne peut pas créer deux commandes depuis le même panier.
    const deleted = await tx.cart.deleteMany({ where: { id: cart.id } });
    if (deleted.count === 0) {
      throw ApiError.badRequest("CART_EMPTY", "Your cart is empty");
    }

    await reserveStock(
      tx,
      cart.items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
    );

    const order = await createOrder(tx, {
      userId,
      cartId: cart.id,
      contact: {
        firstName: input.contactFirstName,
        lastName: input.contactLastName,
        email: input.contactEmail,
        phone: input.contactPhone,
      },
      shipping: {
        recipientName: input.shippingRecipientName,
        phone: input.shippingPhone,
        line1: input.shippingLine1,
        line2: input.shippingLine2 ?? null,
        city: input.shippingCity,
        postalCode: input.shippingPostalCode ?? null,
        country: input.shippingCountry,
      },
      items: cart.items.map((item) => ({
        productId: item.variant.product.id,
        variantId: item.variantId,
        productName: item.variant.product.name,
        productSlug: item.variant.product.slug,
        variantSize: item.variant.size,
        variantColor: item.variant.color,
        unitPrice: item.variant.product.price,
        quantity: item.quantity,
      })),
    });

    return order.id;
  });

  const order = await getOrderById(orderId);
  await notifyOrderConfirmation(order);
  return order;
}
