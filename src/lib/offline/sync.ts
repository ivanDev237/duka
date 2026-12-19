"use client";

import { ApiError, postJson } from "@/lib/client/api";
import type { Sale } from "@/lib/types";
import { localDb, notifyLocalChange } from "./db";

export type SyncResult = {
  synced: number;
  failed: number;
  pending: number;
};

let inFlight: Promise<SyncResult> | null = null;

/**
 * Envoie les ventes en attente, dans l'ordre chronologique.
 *
 * Le serveur est idempotent par clientId : un envoi interrompu après traitement
 * peut être rejoué sans créer de doublon. Une erreur réseau laisse la vente en
 * attente ; une erreur métier la marque en échec pour qu'elle soit visible.
 */
export function syncPendingSales(): Promise<SyncResult> {
  if (inFlight) {
    return inFlight;
  }
  inFlight = runSync().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function runSync(): Promise<SyncResult> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { synced: 0, failed: 0, pending: await localDb().pendingSales.count() };
  }

  const db = localDb();
  const queue = await db.pendingSales
    .where("status")
    .anyOf("pending", "syncing")
    .toArray();
  queue.sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));

  let synced = 0;
  let failed = 0;

  for (const sale of queue) {
    await db.pendingSales.update(sale.clientId, {
      status: "syncing",
      error: undefined,
    });
    notifyLocalChange();

    try {
      await postJson<{ sale: Sale; created: boolean }>("/sales", {
        clientId: sale.clientId,
        paymentMethod: sale.paymentMethod,
        occurredAt: sale.occurredAt,
        items: sale.items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
      });
      await db.pendingSales.delete(sale.clientId);
      synced += 1;
    } catch (error) {
      if (error instanceof ApiError && error.isNetworkError) {
        await db.pendingSales.update(sale.clientId, { status: "pending" });
        notifyLocalChange();
        return {
          synced,
          failed,
          pending: await db.pendingSales.count(),
        };
      }

      await db.pendingSales.update(sale.clientId, {
        status: "failed",
        error:
          error instanceof ApiError
            ? error.message
            : "Erreur inattendue lors de la synchronisation.",
      });
      failed += 1;
    } finally {
      notifyLocalChange();
    }
  }

  return {
    synced,
    failed,
    pending: await db.pendingSales.where("status").anyOf("pending", "syncing").count(),
  };
}

export async function retryPendingSale(clientId: string): Promise<void> {
  await localDb().pendingSales.update(clientId, {
    status: "pending",
    error: undefined,
  });
  notifyLocalChange();
  await syncPendingSales();
}

export async function discardPendingSale(clientId: string): Promise<void> {
  await localDb().pendingSales.delete(clientId);
  notifyLocalChange();
}
