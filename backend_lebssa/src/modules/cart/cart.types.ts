// Cart & Checkout — types du module cart.
import type { ProductImageDto } from "../products/products.types";

export interface CartProductDto {
  id: string;
  name: string;
  slug: string;
  price: string;
  images: ProductImageDto[];
}

export interface CartVariantDto {
  id: string;
  size: string;
  color: string;
  stock: number;
  isActive: boolean;
  product: CartProductDto;
}

export interface CartItemDto {
  id: string;
  quantity: number;
  variantId: string;
  variant: CartVariantDto;
}

export interface CartDto {
  id: string | null;
  items: CartItemDto[];
  subtotal: string;
}

/** Propriétaire du panier : `userId` si authentifié, sinon jeton invité (cookie httpOnly). */
export interface CartOwner {
  userId: string | null;
  guestToken: string | null;
}

/** Résultat d'une opération panier : panier à jour + action éventuelle sur le cookie invité. */
export interface CartResult {
  cart: CartDto;
  /** Nouveau jeton invité à poser en cookie (première mutation d'un invité). */
  guestToken?: string;
  /** Le cookie invité doit être effacé (panier invité fusionné dans le panier du compte). */
  clearGuestCookie?: boolean;
}
