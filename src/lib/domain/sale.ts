import { ValidationError } from "../errors";
import { MAX_INT32 } from "./money";

export type SaleLineRequest = {
  productId: string;
  quantity: number;
};

export type ProductSnapshot = {
  id: string;
  name: string;
  sku: string;
  priceMinor: number;
};

export type PricedSaleLine = {
  productId: string;
  nameSnapshot: string;
  skuSnapshot: string;
  unitPriceMinor: number;
  quantity: number;
  lineTotalMinor: number;
};

export type PricedSale = {
  lines: PricedSaleLine[];
  totalMinor: number;
};

/**
 * Fusionne les lignes qui portent sur le même produit, puis valorise le panier
 * à partir des produits de la base. Le client n'envoie jamais de prix.
 */
export function priceSaleLines(
  request: SaleLineRequest[],
  products: ProductSnapshot[],
): PricedSale {
  if (request.length === 0) {
    throw new ValidationError("Le panier est vide.");
  }

  const quantities = new Map<string, number>();
  for (const line of request) {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
      throw new ValidationError("Quantité invalide.", line);
    }
    quantities.set(line.productId, (quantities.get(line.productId) ?? 0) + line.quantity);
  }

  const byId = new Map(products.map((product) => [product.id, product]));
  const lines: PricedSaleLine[] = [];

  for (const [productId, quantity] of quantities) {
    const product = byId.get(productId);
    if (!product) {
      throw new ValidationError("Produit inconnu pour cette boutique.", { productId });
    }
    if (!Number.isInteger(product.priceMinor) || product.priceMinor < 0) {
      throw new ValidationError("Prix produit invalide.", { productId });
    }

    const lineTotalMinor = product.priceMinor * quantity;
    if (!Number.isSafeInteger(lineTotalMinor) || lineTotalMinor > MAX_INT32) {
      throw new ValidationError("Montant de ligne hors limites.", { productId });
    }

    lines.push({
      productId,
      nameSnapshot: product.name,
      skuSnapshot: product.sku,
      unitPriceMinor: product.priceMinor,
      quantity,
      lineTotalMinor,
    });
  }

  const totalMinor = lines.reduce((total, line) => total + line.lineTotalMinor, 0);
  if (!Number.isSafeInteger(totalMinor) || totalMinor > MAX_INT32) {
    throw new ValidationError("Total de vente hors limites.");
  }

  return { lines, totalMinor };
}
