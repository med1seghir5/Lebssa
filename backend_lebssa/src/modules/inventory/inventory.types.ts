// Inventory — types du module inventory (stock des variantes, ruptures).
export interface InventoryItemDto {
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

/** Ligne de stock à réserver (décrément) ou libérer (annulation). */
export interface StockLine {
  variantId: string;
  quantity: number;
}
