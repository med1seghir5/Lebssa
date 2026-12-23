import type { ProductImage } from "./catalog";

/** Ligne de panier telle que renvoyée par `/api/cart` (variante + produit résumés). */
export interface CartItem {
  id: string;
  quantity: number;
  variantId: string;
  variant: {
    id: string;
    size: string;
    color: string;
    stock: number;
    isActive: boolean;
    product: {
      id: string;
      name: string;
      slug: string;
      price: string;
      images: ProductImage[];
    };
  };
}

export interface Cart {
  id: string | null;
  items: CartItem[];
  subtotal: string;
}

/** Charge utile d'ajout au panier (`POST /api/cart/items`). */
export interface AddCartItemInput {
  variantId: string;
  quantity: number;
}
