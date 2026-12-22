import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  currencyExponent,
  formatMoney,
  sumMinor,
  toMajor,
  toMinor,
} from "@/lib/domain/money";

describe("montants en unités mineures", () => {
  it("connaît l'exposant des devises supportées", () => {
    assert.equal(currencyExponent("KMF"), 0);
    assert.equal(currencyExponent("EUR"), 2);
    assert.equal(currencyExponent("usd"), 2);
  });

  it("refuse une devise inconnue", () => {
    assert.throws(() => currencyExponent("XYZ"), /Devise non supportée/);
  });

  it("convertit une saisie majeure en unités mineures", () => {
    assert.equal(toMinor(12.5, "EUR"), 1250);
    assert.equal(toMinor(7500, "KMF"), 7500);
    assert.equal(toMinor(0.01, "EUR"), 1);
  });

  it("arrondit au centime le plus proche", () => {
    assert.equal(toMinor(19.999, "EUR"), 2000);
  });

  it("refuse un montant qui dépasse la capacité d'un entier 32 bits", () => {
    assert.throws(
      () => toMinor(21_474_836.48, "EUR"),
      /Montant hors limites/,
    );
    assert.throws(() => toMinor(3_000_000_000, "KMF"), /Montant hors limites/);
  });

  it("reconvertit en unité majeure", () => {
    assert.equal(toMajor(1250, "EUR"), 12.5);
    assert.equal(toMajor(7500, "KMF"), 7500);
  });

  it("additionne sans erreur d'arrondi flottant", () => {
    assert.equal(sumMinor([100, 200, 300]), 600);
    // 0.1 + 0.2 en flottant ne vaut pas exactement 0.3 ; en entiers, si.
    assert.equal(sumMinor([10, 20]), 30);
  });

  it("formate le KMF sans décimales", () => {
    const formatted = formatMoney(7500, "KMF").replace(/\s/g, " ");
    assert.equal(formatted, "7 500 KMF");
  });

  it("formate l'euro avec deux décimales", () => {
    const formatted = formatMoney(1250, "EUR").replace(/\s/g, " ");
    assert.equal(formatted, "12,50 €");
  });
});
