import { describe, expect, it } from "vitest";
import {
  adjustmentDelta,
  applyStockDelta,
  assertNonZeroDelta,
  isLowStock,
} from "@/lib/domain/stock";

describe("règles de stock", () => {
  it("signale un produit en alerte au seuil exact", () => {
    expect(isLowStock({ stockQty: 5, lowStockThreshold: 5 })).toBe(true);
    expect(isLowStock({ stockQty: 4, lowStockThreshold: 5 })).toBe(true);
    expect(isLowStock({ stockQty: 6, lowStockThreshold: 5 })).toBe(false);
  });

  it("signale aussi un stock négatif", () => {
    expect(isLowStock({ stockQty: -2, lowStockThreshold: 0 })).toBe(true);
  });

  it("applique un mouvement sans plafonner le stock", () => {
    expect(
      applyStockDelta({ stockQty: 2, lowStockThreshold: 5 }, -4),
    ).toEqual({ stockQty: -2, lowStockThreshold: 5 });
    expect(
      applyStockDelta({ stockQty: 2, lowStockThreshold: 5 }, 10),
    ).toEqual({ stockQty: 12, lowStockThreshold: 5 });
  });

  it("calcule le delta d'un inventaire", () => {
    expect(adjustmentDelta(10, 7)).toBe(-3);
    expect(adjustmentDelta(10, 14)).toBe(4);
    expect(adjustmentDelta(10, 10)).toBe(0);
  });

  it("refuse un inventaire négatif ou non entier", () => {
    expect(() => adjustmentDelta(10, -1)).toThrow();
    expect(() => adjustmentDelta(10, 2.5)).toThrow();
  });

  it("refuse un mouvement nul ou non entier", () => {
    expect(() => assertNonZeroDelta(0)).toThrow();
    expect(() => assertNonZeroDelta(1.5)).toThrow();
    expect(() => assertNonZeroDelta(3)).not.toThrow();
  });
});
