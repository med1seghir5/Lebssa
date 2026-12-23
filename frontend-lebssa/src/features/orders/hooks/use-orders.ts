"use client";

import { useCallback } from "react";
import { useResource, type ResourceState } from "@/hooks/use-resource";
import type { OrderDeliveryDriver, OrderDetail, OrderSummary } from "@/types/orders";
import { ordersService } from "../services/orders.service";

/** Historique des commandes du compte connecté (Admin : toutes les commandes). */
export function useOrders(enabled = true): ResourceState<OrderSummary[]> {
  const loader = useCallback((signal: AbortSignal) => ordersService.list(signal), []);
  return useResource(loader, [], enabled);
}

/** Détail d'une commande du compte connecté (Admin : toute commande). */
export function useOrder(id: string): ResourceState<OrderDetail> {
  const loader = useCallback((signal: AbortSignal) => ordersService.get(id, signal), [id]);
  return useResource(loader, [id], id.length > 0);
}

/** Comptes livreurs proposés au dispatch d'une commande. */
export function useDeliveryDrivers(enabled = true): ResourceState<OrderDeliveryDriver[]> {
  const loader = useCallback(
    (signal: AbortSignal) => ordersService.listDeliveryDrivers(signal),
    [],
  );
  return useResource(loader, [], enabled);
}
