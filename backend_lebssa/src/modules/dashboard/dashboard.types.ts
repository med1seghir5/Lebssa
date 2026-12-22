// Dashboard & Analytics — types du module dashboard.
import type { OrderStatusValue } from "../orders/orders.types";

/** Point journalier de la série de revenus (commandes non annulées). */
export interface DashboardRevenuePointDto {
  /** Jour UTC au format `YYYY-MM-DD`. */
  date: string;
  revenue: string;
  orders: number;
}

export interface DashboardRecentOrderDto {
  id: string;
  number: string;
  customerName: string;
  total: string;
  status: OrderStatusValue;
  createdAt: string;
}

export interface DashboardLowStockVariantDto {
  variantId: string;
  productName: string;
  productSlug: string;
  size: string;
  color: string;
  stock: number;
}

export interface DashboardMetricsDto {
  revenue: {
    /** Somme des totaux des commandes non annulées (chaîne décimale). */
    total: string;
    currency: string;
    orders: number;
    /** Évolution vs les 30 jours précédents (en %), `null` si aucune référence. */
    changePercent: number | null;
  };
  orders: {
    total: number;
    byStatus: Record<OrderStatusValue, number>;
  };
  stock: {
    variants: number;
    units: number;
    outOfStock: number;
    lowStock: number;
    lowStockThreshold: number;
  };
  customers: {
    total: number;
    newLast30Days: number;
  };
  /** 14 derniers jours (UTC), jours sans commande inclus à zéro. */
  revenueSeries: DashboardRevenuePointDto[];
  recentOrders: DashboardRecentOrderDto[];
  lowStockVariants: DashboardLowStockVariantDto[];
  generatedAt: string;
}
