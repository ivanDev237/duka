import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { createSale, getSale, listSales } from "@/lib/services/sale-service";
import {
  createProductFixture,
  createTenant,
  createUser,
  resetDatabase,
} from "../helpers/db";
import { assertPartialObject } from "../helpers/assertions";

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

    assert.equal(result.created, true);
    assert.equal(result.sale.totalMinor, 2 * 7500 + 3 * 1800);
    assert.equal(result.sale.currency, "KMF");
    assert.equal(result.sale.items.length, 2);
    assertPartialObject(result.sale.items[0], {
      nameSnapshot: "Riz 5 kg",
      skuSnapshot: "RIZ-5",
      unitPriceMinor: 7500,
      quantity: 2,
      lineTotalMinor: 15000,
      position: 0,
    });
    assertPartialObject(result.sale.items[1], {
      quantity: 3,
      lineTotalMinor: 5400,
      position: 1,
    });

    const [rizAfter, sucreAfter] = await Promise.all([
      prisma.product.findUniqueOrThrow({ where: { id: riz.id } }),
      prisma.product.findUniqueOrThrow({ where: { id: sucre.id } }),
    ]);
    assert.equal(rizAfter.stockQty, 8);
    assert.equal(sucreAfter.stockQty, 7);

    const movements = await prisma.stockMovement.findMany({
      where: { saleId: result.sale.id },
      orderBy: { delta: "asc" },
    });
    assert.equal(movements.length, 2);
    assert.deepEqual(
      movements.map((movement) => movement.delta),
      [-3, -2],
    );
    assert.ok(movements.every((movement) => movement.reason === "SALE"));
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

    assert.equal(first.created, true);
    assert.equal(second.created, false);
    assert.equal(second.sale.id, first.sale.id);
    assert.equal(second.sale.totalMinor, first.sale.totalMinor);
    assert.equal(await prisma.sale.count(), 1);
    assert.equal(await prisma.stockMovement.count(), 1);
    const product = await prisma.product.findUniqueOrThrow({
      where: { id: riz.id },
    });
    assert.equal(product.stockQty, 8);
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

    assert.equal(a.sale.id, b.sale.id);
    assert.equal([a.created, b.created].filter(Boolean).length, 1);
    assert.equal(await prisma.sale.count(), 1);
    const product = await prisma.product.findUniqueOrThrow({
      where: { id: riz.id },
    });
    assert.equal(product.stockQty, 9);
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

    assert.equal(result.created, true);
    const after = await prisma.product.findUniqueOrThrow({
      where: { id: dernier.id },
    });
    assert.equal(after.stockQty, -2);
  });

  it("refuse un produit qui n'appartient pas à la boutique", async () => {
    const { tenantA, tenantB, cashierB, riz } = await setup();

    await assert.rejects(
      createSale(tenantB.id, cashierB.id, {
        clientId: randomUUID(),
        paymentMethod: "CASH",
        items: [{ productId: riz.id, quantity: 1 }],
      }),
      /Produit inconnu pour cette boutique\./,
    );

    assert.equal(await prisma.sale.count(), 0);
    const product = await prisma.product.findUniqueOrThrow({
      where: { id: riz.id },
    });
    assert.equal(product.stockQty, 10);
    assert.notEqual(tenantA.id, tenantB.id);
  });

  it("isole les ventes entre boutiques", async () => {
    const { tenantA, tenantB, cashierA, cashierB, riz } = await setup();
    const created = await createSale(tenantA.id, cashierA.id, {
      clientId: randomUUID(),
      paymentMethod: "CASH",
      items: [{ productId: riz.id, quantity: 1 }],
    });

    assert.equal(await getSale(tenantB.id, created.sale.id), null);
    assert.equal((await listSales(tenantB.id)).length, 0);
    assert.equal(
      await prisma.sale.count({ where: { tenantId: cashierB.tenantId } }),
      0,
    );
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

    assert.ok(result.sale.occurredAt.getTime() <= Date.now() + 5 * 60 * 1000);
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
    assert.deepEqual(
      sales.map((sale) => sale.id),
      [newer.sale.id, older.sale.id],
    );
  });
});
