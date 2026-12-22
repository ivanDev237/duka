import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { getDashboard } from "@/lib/services/reporting-service";
import { createSale } from "@/lib/services/sale-service";
import {
  createProductFixture,
  createTenant,
  createUser,
  resetDatabase,
} from "../helpers/db";

describe("tableau de bord", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("agrège les ventes du jour, le stock et les alertes", async () => {
    const tenant = await createTenant("Boutique Mlimani");
    const cashier = await createUser(tenant.id, "CASHIER");
    const riz = await createProductFixture(tenant.id, {
      name: "Riz",
      sku: "RIZ",
      priceMinor: 7500,
      stockQty: 10,
      lowStockThreshold: 3,
    });
    const sucre = await createProductFixture(tenant.id, {
      name: "Sucre",
      sku: "SUC",
      priceMinor: 1800,
      stockQty: 5,
      lowStockThreshold: 5,
    });
    const now = new Date();

    // Aujourd'hui : 2 ventes.
    await createSale(tenant.id, cashier.id, {
      clientId: randomUUID(),
      paymentMethod: "CASH",
      occurredAt: now,
      items: [{ productId: riz.id, quantity: 2 }],
    });
    await createSale(tenant.id, cashier.id, {
      clientId: randomUUID(),
      paymentMethod: "MOBILE_MONEY",
      occurredAt: new Date(now.getTime() - 60 * 60 * 1000),
      items: [{ productId: sucre.id, quantity: 1 }],
    });
    // Hier : 1 vente qui ne doit pas compter dans le jour.
    await createSale(tenant.id, cashier.id, {
      clientId: randomUUID(),
      paymentMethod: "CASH",
      occurredAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
      items: [{ productId: riz.id, quantity: 1 }],
    });

    const dashboard = await getDashboard(tenant.id, now);

    assert.deepEqual(dashboard.shop, {
      name: "Boutique Mlimani",
      currency: "KMF",
    });
    assert.equal(dashboard.salesToday.count, 2);
    assert.equal(dashboard.salesToday.totalMinor, 7500 * 2 + 1800);

    // Stock après ventes : riz 10 - 2 - 1 = 7 ; sucre 5 - 1 = 4.
    assert.equal(dashboard.productCount, 2);
    assert.deepEqual(
      dashboard.lowStock.map((product) => product.sku),
      ["SUC"],
    );
    assert.equal(dashboard.lowStockCount, 1);
    // Valeur du stock au prix de vente : 7 * 7500 + 4 * 1800.
    assert.equal(dashboard.stockValueMinor, 7 * 7500 + 4 * 1800);

    assert.equal(dashboard.recentSales.length, 3);
    assert.equal(dashboard.recentSales[0].items.length, 1);
    assert.equal(dashboard.recentSales[0].user.name, "Utilisateur CASHIER");
  });

  it("retourne des compteurs à zéro pour une boutique sans activité", async () => {
    const tenant = await createTenant("Boutique vide");

    const dashboard = await getDashboard(tenant.id);

    assert.deepEqual(dashboard.salesToday, { count: 0, totalMinor: 0 });
    assert.equal(dashboard.lowStockCount, 0);
    assert.equal(dashboard.stockValueMinor, 0);
    assert.deepEqual(dashboard.recentSales, []);
  });

  it("exclut les produits désactivés du stock et des alertes", async () => {
    const tenant = await createTenant();
    await createProductFixture(tenant.id, {
      sku: "ACTIF",
      priceMinor: 1000,
      stockQty: 3,
      lowStockThreshold: 1,
    });
    await createProductFixture(tenant.id, {
      sku: "INACTIF",
      priceMinor: 5000,
      stockQty: 1,
      lowStockThreshold: 10,
      active: false,
    });

    const dashboard = await getDashboard(tenant.id);

    assert.equal(dashboard.productCount, 1);
    assert.equal(dashboard.lowStockCount, 0);
    assert.equal(dashboard.stockValueMinor, 3000);
  });
});
