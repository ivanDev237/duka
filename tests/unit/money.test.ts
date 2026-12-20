import { describe, expect, it } from "vitest";
import {
  currencyExponent,
  formatMoney,
  sumMinor,
  toMajor,
  toMinor,
} from "@/lib/domain/money";

describe("montants en unités mineures", () => {
  it("connaît l'exposant des devises supportées", () => {
    expect(currencyExponent("KMF")).toBe(0);
    expect(currencyExponent("EUR")).toBe(2);
    expect(currencyExponent("usd")).toBe(2);
  });

  it("refuse une devise inconnue", () => {
    expect(() => currencyExponent("XYZ")).toThrow("Devise non supportée");
  });

  it("convertit une saisie majeure en unités mineures", () => {
    expect(toMinor(12.5, "EUR")).toBe(1250);
    expect(toMinor(7500, "KMF")).toBe(7500);
    expect(toMinor(0.01, "EUR")).toBe(1);
  });

  it("arrondit au centime le plus proche", () => {
    expect(toMinor(19.999, "EUR")).toBe(2000);
  });

  it("refuse un montant qui dépasse la capacité d'un entier 32 bits", () => {
    expect(() => toMinor(21_474_836.48, "EUR")).toThrow("Montant hors limites");
    expect(() => toMinor(3_000_000_000, "KMF")).toThrow("Montant hors limites");
  });

  it("reconvertit en unité majeure", () => {
    expect(toMajor(1250, "EUR")).toBe(12.5);
    expect(toMajor(7500, "KMF")).toBe(7500);
  });

  it("additionne sans erreur d'arrondi flottant", () => {
    expect(sumMinor([100, 200, 300])).toBe(600);
    // 0.1 + 0.2 en flottant ne vaut pas exactement 0.3 ; en entiers, si.
    expect(sumMinor([10, 20])).toBe(30);
  });

  it("formate le KMF sans décimales", () => {
    const formatted = formatMoney(7500, "KMF").replace(/\s/g, " ");
    expect(formatted).toBe("7 500 KMF");
  });

  it("formate l'euro avec deux décimales", () => {
    const formatted = formatMoney(1250, "EUR").replace(/\s/g, " ");
    expect(formatted).toBe("12,50 €");
  });
});
