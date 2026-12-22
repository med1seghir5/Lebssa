// Order Management — types du module orders.
export type OrderStatusValue = "CONFIRMED" | "DISPATCHED" | "DELIVERED" | "CANCELLED";

export interface OrderSummaryDto {
  id: string;
  number: string;
  status: OrderStatusValue;
  subtotal: string;
  total: string;
  currency: string;
  createdAt: string;
  deliveredAt: string | null;
  dispatchedAt: string | null;
}

export interface OrderItemDto {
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

export interface OrderStatusEntryDto {
  id: string;
  status: OrderStatusValue;
  note: string | null;
  createdAt: string;
}

export interface OrderDeliveryDriverDto {
  id: string;
  firstName: string;
  lastName: string;
}

export interface OrderDetailDto extends OrderSummaryDto {
  deliveryDriver: OrderDeliveryDriverDto | null;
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
  items: OrderItemDto[];
  statusHistory: OrderStatusEntryDto[];
}
