import { z } from "zod";
import type { Cart, CartItem } from "@/types/cart";

const money = z
  .union([z.string(), z.number()])
  .transform((value) => (typeof value === "number" ? value.toFixed(2) : value));

const cartImageSchema = z.object({
  id: z.string(),
  url: z.string(),
  alt: z.string().nullable().optional(),
  position: z.number().optional(),
});

const cartProductSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  price: money,
  images: z.array(cartImageSchema).default([]),
});

const cartVariantSchema = z.object({
  id: z.string(),
  size: z.string(),
  color: z.string(),
  stock: z.number().default(0),
  isActive: z.boolean().default(true),
  product: cartProductSchema,
});

const cartItemSchema = z.object({
  id: z.string(),
  quantity: z.number().int().positive(),
  variantId: z.string().optional(),
  variant: cartVariantSchema,
});

const cartSchema = z.object({
  id: z.string().nullable().optional(),
  items: z.array(cartItemSchema),
  subtotal: money.optional(),
});

function computeSubtotal(items: CartItem[]): string {
  return items
    .reduce((total, item) => total + Number(item.variant.product.price) * item.quantity, 0)
    .toFixed(2);
}

/** Normalise la réponse de `/api/cart` (objet panier, ou `{ cart }`). */
export function parseCart(payload: unknown): Cart {
  const source =
    payload && typeof payload === "object" && "cart" in payload
      ? (payload as { cart: unknown }).cart
      : payload;

  const parsed = cartSchema.parse(source);

  const items: CartItem[] = parsed.items.map((item) => ({
    id: item.id,
    quantity: item.quantity,
    variantId: item.variantId ?? item.variant.id,
    variant: {
      id: item.variant.id,
      size: item.variant.size,
      color: item.variant.color,
      stock: item.variant.stock,
      isActive: item.variant.isActive,
      product: {
        id: item.variant.product.id,
        name: item.variant.product.name,
        slug: item.variant.product.slug,
        price: item.variant.product.price,
        images: item.variant.product.images.map((image, index) => ({
          id: image.id,
          url: image.url,
          alt: image.alt ?? null,
          position: image.position ?? index,
        })),
      },
    },
  }));

  return {
    id: parsed.id ?? null,
    items,
    subtotal: parsed.subtotal ?? computeSubtotal(items),
  };
}
