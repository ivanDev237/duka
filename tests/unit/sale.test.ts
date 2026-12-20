import { describe, expect, it } from "vitest";
import { priceSaleLines, type ProductSnapshot } from "@/lib/domain/sale";

const products: ProductSnapshot[] = [
  { id: "p-riz", name: "Riz 5 kg", sku: "RIZ-5", priceMinor: 7500 },
  { id: "p-sucre", name: "Sucre 1 kg", sku: "SUC-1", priceMinor: 1800 },
];

describe("valorisation d'un panier", () => {
  it("calcule les totaux à partir des prix produits", () => {
    const result = priceSaleLines(
      [
        { productId: "p-riz", quantity: 2 },
        { productId: "p-sucre", quantity: 3 },
      ],
      products,
    );

    expect(result.lines).toEqual([
      {
        productId: "p-riz",
        nameSnapshot: "Riz 5 kg",
        skuSnapshot: "RIZ-5",
        unitPriceMinor: 7500,
        quantity: 2,
        lineTotalMinor: 15000,
      },
      {
        productId: "p-sucre",
        nameSnapshot: "Sucre 1 kg",
        skuSnapshot: "SUC-1",
        unitPriceMinor: 1800,
        quantity: 3,
        lineTotalMinor: 5400,
      },
    ]);
    expect(result.totalMinor).toBe(20400);
  });

  it("fusionne les lignes qui portent sur le même produit", () => {
    const result = priceSaleLines(
      [
        { productId: "p-riz", quantity: 1 },
        { productId: "p-riz", quantity: 2 },
      ],
      products,
    );

    expect(result.lines).toHaveLength(1);
    expect(result.lines[0].quantity).toBe(3);
    expect(result.totalMinor).toBe(22500);
  });

  it("refuse un produit inconnu", () => {
    expect(() =>
      priceSaleLines([{ productId: "inconnu", quantity: 1 }], products),
    ).toThrow("Produit inconnu pour cette boutique.");
  });

  it("refuse une ligne dont le total dépasse un entier 32 bits", () => {
    const cher: ProductSnapshot[] = [
      { id: "p-cher", name: "Produit cher", sku: "CHER", priceMinor: 2_000_000_000 },
    ];
    expect(() =>
      priceSaleLines([{ productId: "p-cher", quantity: 2 }], cher),
    ).toThrow("Montant de ligne hors limites.");
  });

  it("refuse un total de panier qui dépasse un entier 32 bits", () => {
    const produits: ProductSnapshot[] = [
      { id: "p-a", name: "A", sku: "A", priceMinor: 1_500_000_000 },
      { id: "p-b", name: "B", sku: "B", priceMinor: 1_500_000_000 },
    ];
    expect(() =>
      priceSaleLines(
        [
          { productId: "p-a", quantity: 1 },
          { productId: "p-b", quantity: 1 },
        ],
        produits,
      ),
    ).toThrow("Total de vente hors limites.");
  });

  it("refuse un panier vide", () => {
    expect(() => priceSaleLines([], products)).toThrow("Le panier est vide.");
  });

  it("refuse une quantité nulle ou négative", () => {
    expect(() =>
      priceSaleLines([{ productId: "p-riz", quantity: 0 }], products),
    ).toThrow("Quantité invalide.");
    expect(() =>
      priceSaleLines([{ productId: "p-riz", quantity: -2 }], products),
    ).toThrow("Quantité invalide.");
    expect(() =>
      priceSaleLines([{ productId: "p-riz", quantity: 1.5 }], products),
    ).toThrow("Quantité invalide.");
  });
});
