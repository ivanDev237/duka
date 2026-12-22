import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  adjustmentDelta,
  applyStockDelta,
  assertNonZeroDelta,
  isLowStock,
} from "@/lib/domain/stock";

describe("règles de stock", () => {
  it("signale un produit en alerte au seuil exact", () => {
    assert.equal(isLowStock({ stockQty: 5, lowStockThreshold: 5 }), true);
    assert.equal(isLowStock({ stockQty: 4, lowStockThreshold: 5 }), true);
    assert.equal(isLowStock({ stockQty: 6, lowStockThreshold: 5 }), false);
  });

  it("signale aussi un stock négatif", () => {
    assert.equal(isLowStock({ stockQty: -2, lowStockThreshold: 0 }), true);
  });

  it("applique un mouvement sans plafonner le stock", () => {
    assert.deepEqual(
      applyStockDelta({ stockQty: 2, lowStockThreshold: 5 }, -4),
      { stockQty: -2, lowStockThreshold: 5 },
    );
    assert.deepEqual(
      applyStockDelta({ stockQty: 2, lowStockThreshold: 5 }, 10),
      { stockQty: 12, lowStockThreshold: 5 },
    );
  });

  it("calcule le delta d'un inventaire", () => {
    assert.equal(adjustmentDelta(10, 7), -3);
    assert.equal(adjustmentDelta(10, 14), 4);
    assert.equal(adjustmentDelta(10, 10), 0);
  });

  it("refuse un inventaire négatif ou non entier", () => {
    assert.throws(() => adjustmentDelta(10, -1));
    assert.throws(() => adjustmentDelta(10, 2.5));
  });

  it("refuse un mouvement nul ou non entier", () => {
    assert.throws(() => assertNonZeroDelta(0));
    assert.throws(() => assertNonZeroDelta(1.5));
    assert.doesNotThrow(() => assertNonZeroDelta(3));
  });
});
