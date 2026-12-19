"use client";

import Dexie, { type Table } from "dexie";
import type { PaymentMethod, Product } from "@/lib/types";

export type LocalProduct = Pick<
  Product,
  "id" | "name" | "sku" | "priceMinor" | "stockQty" | "lowStockThreshold" | "active"
> & { updatedAt: string };

export type LocalPendingSale = {
  clientId: string;
  paymentMethod: PaymentMethod;
  currency: string;
  totalMinor: number;
  occurredAt: string;
  createdAt: string;
  items: {
    productId: string;
    name: string;
    sku: string;
    unitPriceMinor: number;
    quantity: number;
  }[];
  status: "pending" | "syncing" | "failed";
  error?: string;
};

class DukaLocalDatabase extends Dexie {
  products!: Table<LocalProduct, string>;
  pendingSales!: Table<LocalPendingSale, string>;

  constructor() {
    super("duka-local");
    this.version(1).stores({
      products: "id, sku, name",
      pendingSales: "clientId, status, createdAt, occurredAt",
    });
  }
}

let instance: DukaLocalDatabase | null = null;

/** Ouvre IndexedDB à la demande, uniquement côté navigateur. */
export function localDb(): DukaLocalDatabase {
  if (!instance) {
    instance = new DukaLocalDatabase();
  }
  return instance;
}

type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribeLocalChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyLocalChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

export async function cacheProducts(products: Product[]): Promise<void> {
  const db = localDb();
  await db.transaction("rw", db.products, async () => {
    await db.products.clear();
    await db.products.bulkPut(
      products.map((product) => ({
        id: product.id,
        name: product.name,
        sku: product.sku,
        priceMinor: product.priceMinor,
        stockQty: product.stockQty,
        lowStockThreshold: product.lowStockThreshold,
        active: product.active,
        updatedAt: product.updatedAt,
      })),
    );
  });
}

export async function getCachedProducts(): Promise<LocalProduct[]> {
  return localDb().products.orderBy("name").toArray();
}

export async function decrementCachedStock(
  lines: { productId: string; quantity: number }[],
): Promise<void> {
  const db = localDb();
  await db.transaction("rw", db.products, async () => {
    for (const line of lines) {
      const product = await db.products.get(line.productId);
      if (product) {
        await db.products.update(line.productId, {
          stockQty: product.stockQty - line.quantity,
        });
      }
    }
  });
}

export async function enqueueSale(sale: LocalPendingSale): Promise<void> {
  await localDb().pendingSales.put(sale);
  notifyLocalChange();
}

export async function listPendingSales(): Promise<LocalPendingSale[]> {
  const sales = await localDb().pendingSales.toArray();
  return sales.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function pendingSalesCount(): Promise<number> {
  return localDb().pendingSales.count();
}
