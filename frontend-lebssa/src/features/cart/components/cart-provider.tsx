"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { isUnavailableError } from "@/lib/api-client";
import type { AddCartItemInput, Cart } from "@/types/cart";
import { cartService } from "../services/cart.service";

export type CartStatus = "loading" | "ready" | "unavailable" | "error";

export interface CartContextValue {
  cart: Cart | null;
  status: CartStatus;
  itemCount: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  reload: () => void;
  addItem: (input: AddCartItemInput) => Promise<boolean>;
  updateItem: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  /** Ligne en cours de mise à jour (quantité / suppression). */
  pendingItemId: string | null;
  isAdding: boolean;
  mutationError: boolean;
  clearMutationError: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

const EMPTY_CART: Cart = { id: null, items: [], subtotal: "0.00" };

/**
 * État du panier partagé par le storefront (tiroir, page panier, checkout).
 * Le panier vit côté Backend API ; ce provider ne fait que le refléter.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const { status: authStatus } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const [status, setStatus] = useState<CartStatus>("loading");
  const [isOpen, setIsOpen] = useState(false);
  const [pendingItemId, setPendingItemId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [mutationError, setMutationError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const previousAuth = useRef<string>("");
  const previousReload = useRef(reloadKey);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  // Charge (ou recharge) le panier à chaque changement de session : invité ↔ connecté.
  // Recharge à chaque changement de session (invité ↔ connecté) ou demande explicite de reload().
  useEffect(() => {
    const authChanged = previousAuth.current !== authStatus;
    const reloadRequested = previousReload.current !== reloadKey;
    if (authStatus === "loading" || (!authChanged && !reloadRequested)) {
      return;
    }
    previousAuth.current = authStatus;
    previousReload.current = reloadKey;

    const controller = new AbortController();
    setStatus("loading");

    cartService
      .get(controller.signal)
      .then((next) => {
        setCart(next);
        setStatus("ready");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setCart(null);
        setStatus(isUnavailableError(error) ? "unavailable" : "error");
      });

    return () => controller.abort();
  }, [authStatus, reloadKey]);

  const openCart = useCallback(() => {
    setMutationError(false);
    setIsOpen(true);
  }, []);
  const closeCart = useCallback(() => setIsOpen(false), []);
  const clearMutationError = useCallback(() => setMutationError(false), []);

  const applyResult = useCallback(
    async (result: Cart | null) => {
      if (result) {
        setCart(result);
        setStatus("ready");
        return;
      }
      // Mutation sans corps de réponse : on relit le panier.
      const fresh = await cartService.get();
      setCart(fresh);
      setStatus("ready");
    },
    [],
  );

  const addItem = useCallback(
    async (input: AddCartItemInput): Promise<boolean> => {
      setIsAdding(true);
      setMutationError(false);
      try {
        await applyResult(await cartService.addItem(input));
        setIsOpen(true);
        return true;
      } catch {
        setMutationError(true);
        return false;
      } finally {
        setIsAdding(false);
      }
    },
    [applyResult],
  );

  const updateItem = useCallback(
    async (itemId: string, quantity: number) => {
      setPendingItemId(itemId);
      setMutationError(false);
      try {
        await applyResult(await cartService.updateItem(itemId, quantity));
      } catch {
        setMutationError(true);
      } finally {
        setPendingItemId(null);
      }
    },
    [applyResult],
  );

  const removeItem = useCallback(
    async (itemId: string) => {
      setPendingItemId(itemId);
      setMutationError(false);
      try {
        await applyResult(await cartService.removeItem(itemId));
      } catch {
        setMutationError(true);
      } finally {
        setPendingItemId(null);
      }
    },
    [applyResult],
  );

  const value = useMemo<CartContextValue>(() => {
    const safeCart = cart ?? EMPTY_CART;
    const itemCount = safeCart.items.reduce((total, item) => total + item.quantity, 0);

    return {
      cart: cart ?? (status === "loading" ? null : EMPTY_CART),
      status,
      itemCount,
      isOpen,
      openCart,
      closeCart,
      reload,
      addItem,
      updateItem,
      removeItem,
      pendingItemId,
      isAdding,
      mutationError,
      clearMutationError,
    };
  }, [
    cart,
    status,
    isOpen,
    openCart,
    closeCart,
    reload,
    addItem,
    updateItem,
    removeItem,
    pendingItemId,
    isAdding,
    mutationError,
    clearMutationError,
  ]);

  return <CartContext value={value}>{children}</CartContext>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used inside <CartProvider>");
  }
  return context;
}
