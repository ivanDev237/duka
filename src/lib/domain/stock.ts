/**
 * Règles de stock. Le stock ne se modifie que par un mouvement.
 * Un stock peut devenir négatif : une vente encaissée est un fait.
 */

export type StockState = {
  stockQty: number;
  lowStockThreshold: number;
};

export function isLowStock(product: StockState): boolean {
  return product.stockQty <= product.lowStockThreshold;
}

export function applyStockDelta(product: StockState, delta: number): StockState {
  return {
    ...product,
    stockQty: product.stockQty + delta,
  };
}

export function assertNonZeroDelta(delta: number): void {
  if (!Number.isInteger(delta) || delta === 0) {
    throw new Error("Le mouvement de stock doit être un entier non nul.");
  }
}

/** Signe d'un ajustement d'inventaire : on fournit la nouvelle valeur absolue. */
export function adjustmentDelta(currentQty: number, newQty: number): number {
  if (!Number.isInteger(newQty) || newQty < 0) {
    throw new Error("La quantité d'inventaire doit être un entier positif ou nul.");
  }
  return newQty - currentQty;
}
