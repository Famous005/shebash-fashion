"use client";

import {
  createContext, useContext, useEffect, useState, useCallback, ReactNode,
} from "react";
import { CartItem, CartProductItem, CartServiceItem, loadCart, saveCart } from "@/lib/cart";

interface CartContextValue {
  items: CartItem[];
  productCount: number;
  serviceCount: number;
  totalCount: number;
  subtotalNgn: number;
  addProduct: (item: Omit<CartProductItem, "kind">) => void;
  addService: (item: Omit<CartServiceItem, "kind" | "local_id">) => void;
  updateProductQuantity: (variantId: number, quantity: number) => void;
  removeProduct: (variantId: number) => void;
  removeService: (localId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  // Lazy initializer runs once on mount, client-side only — no effect needed
  const [items, setItems] = useState<CartItem[]>(() => loadCart());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // Mark hydrated after first client render so SSR/client mismatch is avoided
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) saveCart(items);
  }, [items, hydrated]);

  const addProduct = useCallback((item: Omit<CartProductItem, "kind">) => {
    setItems(prev => {
      const existing = prev.find(
        i => i.kind === "product" && i.variant_id === item.variant_id
      );
      if (existing) {
        return prev.map(i =>
          i.kind === "product" && i.variant_id === item.variant_id
            ? { ...i, quantity: i.quantity + item.quantity }
            : i
        );
      }
      return [...prev, { ...item, kind: "product" as const }];
    });
  }, []);

  const addService = useCallback((item: Omit<CartServiceItem, "kind" | "local_id">) => {
    const local_id = `svc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setItems(prev => [...prev, { ...item, kind: "service" as const, local_id }]);
  }, []);

  const updateProductQuantity = useCallback((variantId: number, quantity: number) => {
    setItems(prev =>
      prev.map(i =>
        i.kind === "product" && i.variant_id === variantId
          ? { ...i, quantity: Math.max(1, quantity) }
          : i
      )
    );
  }, []);

  const removeProduct = useCallback((variantId: number) => {
    setItems(prev => prev.filter(i => !(i.kind === "product" && i.variant_id === variantId)));
  }, []);

  const removeService = useCallback((localId: string) => {
    setItems(prev => prev.filter(i => !(i.kind === "service" && i.local_id === localId)));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const productCount = items
    .filter((i): i is CartProductItem => i.kind === "product")
    .reduce((sum, i) => sum + i.quantity, 0);
  const serviceCount = items.filter(i => i.kind === "service").length;
  const totalCount = productCount + serviceCount;
  const subtotalNgn = items.reduce((sum, i) => {
    if (i.kind === "product") return sum + parseFloat(i.unit_price_ngn) * i.quantity;
    return sum + parseFloat(i.unit_price_ngn);
  }, 0);

  return (
    <CartContext.Provider
      value={{ items, productCount, serviceCount, totalCount, subtotalNgn, addProduct, addService, updateProductQuantity, removeProduct, removeService, clearCart }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}