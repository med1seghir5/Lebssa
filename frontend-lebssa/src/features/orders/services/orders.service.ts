import { apiRequest } from "@/lib/api-client";
import type { OrderDeliveryDriver, OrderDetail, OrderStatus, OrderSummary } from "@/types/orders";
import {
  parseDeliveryDriverList,
  parseOrderDetail,
  parseOrderList,
} from "../schemas/order.schema";

/** Order Management — commandes du compte connecté et actions Admin (statut, dispatch, remise). */
export const ordersService = {
  async list(signal?: AbortSignal): Promise<OrderSummary[]> {
    const payload = await apiRequest<unknown>("/orders", { signal });
    return parseOrderList(payload);
  },

  async get(id: string, signal?: AbortSignal): Promise<OrderDetail> {
    const payload = await apiRequest<unknown>(`/orders/${encodeURIComponent(id)}`, { signal });
    return parseOrderDetail(payload);
  },

  /** Admin : changement de statut contrôlé (`PATCH /api/orders/:id/status`). */
  async updateStatus(
    id: string,
    input: { status: OrderStatus; note?: string },
  ): Promise<OrderDetail> {
    const payload = await apiRequest<unknown>(`/orders/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: input,
    });
    return parseOrderDetail(payload);
  },

  /** Admin : dispatch au livreur (`PATCH /api/orders/:id/dispatch`). */
  async dispatch(id: string, deliveryDriverId: string): Promise<OrderDetail> {
    const payload = await apiRequest<unknown>(`/orders/${encodeURIComponent(id)}/dispatch`, {
      method: "PATCH",
      body: { deliveryDriverId },
    });
    return parseOrderDetail(payload);
  },

  /** Admin : confirme la remise du colis (`PATCH /api/orders/:id/delivery`). */
  async markDelivered(id: string, note?: string): Promise<OrderDetail> {
    const payload = await apiRequest<unknown>(`/orders/${encodeURIComponent(id)}/delivery`, {
      method: "PATCH",
      body: note ? { note } : {},
    });
    return parseOrderDetail(payload);
  },

  /** Comptes livreurs disponibles pour un dispatch (`GET /api/users?role=DELIVERY_DRIVER`). */
  async listDeliveryDrivers(signal?: AbortSignal): Promise<OrderDeliveryDriver[]> {
    const payload = await apiRequest<unknown>("/users?role=DELIVERY_DRIVER&pageSize=100", {
      signal,
    });
    return parseDeliveryDriverList(payload);
  },
};
