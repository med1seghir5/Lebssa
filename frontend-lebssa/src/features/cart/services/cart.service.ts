import { apiRequest } from "@/lib/api-client";
import type { AddCartItemInput, Cart } from "@/types/cart";
import type { CheckoutInput, OrderDetail } from "@/types/orders";
import { parseCart } from "../schemas/cart.schema";

/**
 * Cart & Checkout — contrat documenté dans `backend_lebssa/src/modules/cart/cart.routes.ts`.
 * Les mutations renvoient le panier à jour (ou rien → relecture côté provider).
 */
export const cartService = {
  async get(signal?: AbortSignal): Promise<Cart> {
    const payload = await apiRequest<unknown>("/cart", { signal });
    return parseCart(payload);
  },

  async addItem(input: AddCartItemInput): Promise<Cart | null> {
    const payload = await apiRequest<unknown>("/cart/items", { method: "POST", body: input });
    return payload == null ? null : parseCart(payload);
  },

  async updateItem(itemId: string, quantity: number): Promise<Cart | null> {
    const payload = await apiRequest<unknown>(`/cart/items/${encodeURIComponent(itemId)}`, {
      method: "PATCH",
      body: { quantity },
    });
    return payload == null ? null : parseCart(payload);
  },

  async removeItem(itemId: string): Promise<Cart | null> {
    const payload = await apiRequest<unknown>(`/cart/items/${encodeURIComponent(itemId)}`, {
      method: "DELETE",
    });
    return payload == null ? null : parseCart(payload);
  },

  checkout(input: CheckoutInput): Promise<OrderDetail> {
    return apiRequest<OrderDetail>("/cart/checkout", { method: "POST", body: input });
  },
};
