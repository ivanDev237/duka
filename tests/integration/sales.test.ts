import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { createSale, getSale, listSales } from "@/lib/services/sale-service";
import {
  createProductFixture,
  createTenant,
  createUser,
  resetDatabase,
} from "../helpers/db";

async function setup() {
  const tenantA = await createTenant("Boutique A");
  const tenantB = await createTenant("Boutique B");
  const cashierA = await createUser(tenantA.id, "CASHIER");
  const cashierB = await createUser(tenantB.id, "CASHIER");
  const riz = await createProductFixture(tenantA.id, {
    name: "Riz 5 kg",
    sku: "RIZ-5",
    priceMinor: 7500,
    stockQty: 10,
  });
  const sucre = await createProductFixture(tenantA.id, {
    name: "Sucre 1 kg",
    sku: "SUC-1",
    priceMinor: 1800,
    stockQty: 10,
  });
  return { tenantA, tenantB, cashierA, cashierB, riz, sucre };
}

describe("ventes et synchronisation", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("enregistre une vente, calcule le total serveur et décrémente le stock", async () => {
    const { tenantA, cashierA, riz, sucre } = await setup();
    const clientId = randomUUID();

    const result = await createSale(tenantA.id, cashierA.id, {
      clientId,
      paymentMethod: "CASH",
      items: [
        { productId: riz.id, quantity: 2 },
        { productId: sucre.id, quantity: 3 },
      ],
    });

    expect(result.created).toBe(true);
    expect(result.sale.totalMinor).toBe(2 * 7500 + 3 * 1800);
    expect(result.sale.currency).toBe("KMF");
    expect(result.sale.items).toHaveLength(2);
    expect(result.sale.items[0]).toMatchObject({
      nameSnapshot: "Riz 5 kg",
      skuSnapshot: "RIZ-5",
      unitPriceMinor: 7500,
      quantity: 2,
      lineTotalMinor: 15000,
      position: 0,
    });
    expect(result.sale.items[1]).toMatchObject({
      quantity: 3,
      lineTotalMinor: 5400,
      position: 1,
    });

    const [rizAfter, sucreAfter] = await Promise.all([
      prisma.product.findUniqueOrThrow({ where: { id: riz.id } }),
      prisma.product.findUniqueOrThrow({ where: { id: sucre.id } }),
    ]);
    expect(rizAfter.stockQty).toBe(8);
    expect(sucreAfter.stockQty).toBe(7);

    const movements = await prisma.stockMovement.findMany({
      where: { saleId: result.sale.id },
      orderBy: { delta: "asc" },
    });
    expect(movements).toHaveLength(2);
    expect(movements.map((movement) => movement.delta)).toEqual([-3, -2]);
    expect(movements.every((movement) => movement.reason === "SALE")).toBe(true);
  });

  it("rejoue le même encaissement sans créer de doublon", async () => {
    const { tenantA, cashierA, riz } = await setup();
    const clientId = randomUUID();
    const payload = {
      clientId,
      paymentMethod: "CASH" as const,
      items: [{ productId: riz.id, quantity: 2 }],
    };

    const first = await createSale(tenantA.id, cashierA.id, payload);
    const second = await createSale(tenantA.id, cashierA.id, {
      ...payload,
      items: [{ productId: riz.id, quantity: 5 }],
    });

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.sale.id).toBe(first.sale.id);
    expect(second.sale.totalMinor).toBe(first.sale.totalMinor);
    expect(await prisma.sale.count()).toBe(1);
    expect(await prisma.stockMovement.count()).toBe(1);
    expect(
      (await prisma.product.findUniqueOrThrow({ where: { id: riz.id } })).stockQty,
    ).toBe(8);
  });

  it("gère deux synchronisations concurrentes du même encaissement", async () => {
    const { tenantA, cashierA, riz } = await setup();
    const clientId = randomUUID();
    const payload = {
      clientId,
      paymentMethod: "MOBILE_MONEY" as const,
      items: [{ productId: riz.id, quantity: 1 }],
    };

    const [a, b] = await Promise.all([
      createSale(tenantA.id, cashierA.id, payload),
      createSale(tenantA.id, cashierA.id, payload),
    ]);

    expect(a.sale.id).toBe(b.sale.id);
    expect([a.created, b.created].filter(Boolean)).toHaveLength(1);
    expect(await prisma.sale.count()).toBe(1);
    expect(
      (await prisma.product.findUniqueOrThrow({ where: { id: riz.id } })).stockQty,
    ).toBe(9);
  });

  it("accepte une vente hors ligne qui rend le stock négatif", async () => {
    const { tenantA, cashierA } = await setup();
    const dernier = await createProductFixture(tenantA.id, {
      sku: "DERNIER",
      priceMinor: 1000,
      stockQty: 1,
      lowStockThreshold: 1,
    });

    const result = await createSale(tenantA.id, cashierA.id, {
      clientId: randomUUID(),
      paymentMethod: "CASH",
      items: [{ productId: dernier.id, quantity: 3 }],
    });

    expect(result.created).toBe(true);
    const after = await prisma.product.findUniqueOrThrow({
      where: { id: dernier.id },
    });
    expect(after.stockQty).toBe(-2);
  });

  it("refuse un produit qui n'appartient pas à la boutique", async () => {
    const { tenantA, tenantB, cashierB, riz } = await setup();

    await expect(
      createSale(tenantB.id, cashierB.id, {
        clientId: randomUUID(),
        paymentMethod: "CASH",
        items: [{ productId: riz.id, quantity: 1 }],
      }),
    ).rejects.toThrow("Produit inconnu pour cette boutique.");

    expect(await prisma.sale.count()).toBe(0);
    const product = await prisma.product.findUniqueOrThrow({
      where: { id: riz.id },
    });
    expect(product.stockQty).toBe(10);
    expect(tenantA.id).not.toBe(tenantB.id);
  });

  it("isole les ventes entre boutiques", async () => {
    const { tenantA, tenantB, cashierA, cashierB, riz } = await setup();
    const created = await createSale(tenantA.id, cashierA.id, {
      clientId: randomUUID(),
      paymentMethod: "CASH",
      items: [{ productId: riz.id, quantity: 1 }],
    });

    expect(await getSale(tenantB.id, created.sale.id)).toBeNull();
    expect(await listSales(tenantB.id)).toHaveLength(0);
    expect(
      await prisma.sale.count({ where: { tenantId: cashierB.tenantId } }),
    ).toBe(0);
  });

  it("remplace une date de vente trop éloignée dans le futur", async () => {
    const { tenantA, cashierA, riz } = await setup();
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const result = await createSale(tenantA.id, cashierA.id, {
      clientId: randomUUID(),
      paymentMethod: "CASH",
      occurredAt: future,
      items: [{ productId: riz.id, quantity: 1 }],
    });

    expect(result.sale.occurredAt.getTime()).toBeLessThanOrEqual(
      Date.now() + 5 * 60 * 1000,
    );
  });

  it("liste les ventes de la plus récente à la plus ancienne", async () => {
    const { tenantA, cashierA, riz } = await setup();
    const older = await createSale(tenantA.id, cashierA.id, {
      clientId: randomUUID(),
      paymentMethod: "CASH",
      occurredAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      items: [{ productId: riz.id, quantity: 1 }],
    });
    const newer = await createSale(tenantA.id, cashierA.id, {
      clientId: randomUUID(),
      paymentMethod: "CASH",
      occurredAt: new Date(Date.now() - 5 * 60 * 1000),
      items: [{ productId: riz.id, quantity: 2 }],
    });

    const sales = await listSales(tenantA.id);
    expect(sales.map((sale) => sale.id)).toEqual([newer.sale.id, older.sale.id]);
  });
});
