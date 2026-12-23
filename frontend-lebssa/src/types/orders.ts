export type OrderStatus = "CONFIRMED" | "DISPATCHED" | "DELIVERED" | "CANCELLED";

export interface OrderItem {
  id: string;
  productId: string | null;
  productName: string;
  productSlug: string;
  variantSize: string;
  variantColor: string;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
}

export interface OrderStatusEntry {
  id: string;
  status: OrderStatus;
  note: string | null;
  createdAt: string;
}

export interface OrderSummary {
  id: string;
  number: string;
  status: OrderStatus;
  subtotal: string;
  total: string;
  currency: string;
  createdAt: string;
  deliveredAt: string | null;
  dispatchedAt: string | null;
}

export interface OrderDeliveryDriver {
  id: string;
  firstName: string;
  lastName: string;
}

export interface OrderDetail extends OrderSummary {
  /** Livreur assigné au dispatch (renseigné par l'API). */
  deliveryDriver?: OrderDeliveryDriver | null;
  contactFirstName: string;
  contactLastName: string;
  contactEmail: string;
  contactPhone: string;
  shippingRecipientName: string;
  shippingPhone: string;
  shippingLine1: string;
  shippingLine2: string | null;
  shippingCity: string;
  shippingPostalCode: string | null;
  shippingCountry: string;
  items: OrderItem[];
  statusHistory: OrderStatusEntry[];
}

/** Charge utile de confirmation de commande (`POST /api/cart/checkout`). */
export interface CheckoutInput {
  contactFirstName: string;
  contactLastName: string;
  contactEmail: string;
  contactPhone: string;
  shippingRecipientName: string;
  shippingPhone: string;
  shippingLine1: string;
  shippingLine2?: string;
  shippingCity: string;
  shippingPostalCode?: string;
  shippingCountry: string;
}
