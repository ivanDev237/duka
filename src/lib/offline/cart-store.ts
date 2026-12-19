"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { LocalProduct } from "./db";

export type CartItem = {
  productId: string;
  name: string;
  sku: string;
  unitPriceMinor: number;
  quantity: number;
};

type CartState = {
  items: CartItem[];
  add: (product: LocalProduct, quantity?: number) => void;
  increment: (productId: string) => void;
  decrement: (productId: string) => void;
  remove: (productId: string) => void;
  clear: () => void;
};

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      add: (product, quantity = 1) =>
        set((state) => {
          const existing = state.items.find(
            (item) => item.productId === product.id,
          );
          if (existing) {
            return {
              items: state.items.map((item) =>
                item.productId === product.id
                  ? { ...item, quantity: item.quantity + quantity }
                  : item,
              ),
            };
          }
          return {
            items: [
              ...state.items,
              {
                productId: product.id,
                name: product.name,
                sku: product.sku,
                unitPriceMinor: product.priceMinor,
                quantity,
              },
            ],
          };
        }),
      increment: (productId) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.productId === productId
              ? { ...item, quantity: item.quantity + 1 }
              : item,
          ),
        })),
      decrement: (productId) =>
        set((state) => ({
          items: state.items
            .map((item) =>
              item.productId === productId
                ? { ...item, quantity: item.quantity - 1 }
                : item,
            )
            .filter((item) => item.quantity > 0),
        })),
      remove: (productId) =>
        set((state) => ({
          items: state.items.filter((item) => item.productId !== productId),
        })),
      clear: () => set({ items: [] }),
    }),
    {
      name: "duka-cart",
      version: 1,
      // La réhydratation est déclenchée dans un effet, après le montage, pour
      // éviter une divergence entre le HTML serveur et le premier rendu client.
      skipHydration: true,
    },
  ),
);

export function cartTotalMinor(items: CartItem[]): number {
  return items.reduce(
    (total, item) => total + item.unitPriceMinor * item.quantity,
    0,
  );
}
