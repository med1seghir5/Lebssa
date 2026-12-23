/** Types des modules d'administration (dashboard, stock, comptes). */
import type { Paginated } from "./api";
import type { User } from "./auth";
import type { OrderStatus } from "./orders";

/** Point journalier de la série de revenus (`GET /api/dashboard/metrics`). */
export interface DashboardRevenuePoint {
  date: string;
  revenue: string;
  orders: number;
}

export interface DashboardRecentOrder {
  id: string;
  number: string;
  customerName: string;
  total: string;
  status: OrderStatus;
  createdAt: string;
}

export interface DashboardLowStockVariant {
  variantId: string;
  productName: string;
  productSlug: string;
  size: string;
  color: string;
  stock: number;
}

/** `GET /api/dashboard/metrics` — statistiques Admin (lecture seule). */
export interface DashboardMetrics {
  revenue: { total: string; currency: string; orders: number; changePercent: number | null };
  orders: { total: number; byStatus: Record<OrderStatus, number> };
  stock: {
    variants: number;
    units: number;
    outOfStock: number;
    lowStock: number;
    lowStockThreshold: number;
  };
  customers: { total: number; newLast30Days: number };
  revenueSeries: DashboardRevenuePoint[];
  recentOrders: DashboardRecentOrder[];
  lowStockVariants: DashboardLowStockVariant[];
  generatedAt: string;
}

/** `GET /api/inventory` — variante en stock avec son article. */
export interface InventoryItem {
  variantId: string;
  productId: string;
  productName: string;
  productSlug: string;
  size: string;
  color: string;
  sku: string | null;
  stock: number;
  isActive: boolean;
  inStock: boolean;
}

export type InventoryPage = Paginated<InventoryItem>;
export type UsersPage = Paginated<User>;
