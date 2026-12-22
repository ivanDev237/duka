import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import {
  adjustStock,
  createProduct,
  getProduct,
  listProducts,
  updateProduct,
} from "@/lib/services/product-service";
import {
  createProductFixture,
  createTenant,
  createUser,
  resetDatabase,
} from "../helpers/db";
import {
  assertPartialObject,
  assertRejectsWith,
} from "../helpers/assertions";

describe("catalogue et stock", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("crée un produit et trace le stock initial", async () => {
    const tenant = await createTenant();
    const owner = await createUser(tenant.id, "OWNER");

    const product = await createProduct(tenant.id, owner.id, {
      name: "Riz parfumé 5 kg",
      sku: "riz-5",
      price: 7500,
      stockQty: 12,
      lowStockThreshold: 4,
    });

    assert.equal(product.sku, "RIZ-5");
    assert.equal(product.priceMinor, 7500);
    assert.equal(product.stockQty, 12);

    const movements = await prisma.stockMovement.findMany();
    assert.equal(movements.length, 1);
    assertPartialObject(movements[0], {
      productId: product.id,
      userId: owner.id,
      delta: 12,
      reason: "RESTOCK",
    });
  });

  it("convertit un prix en euros vers les centimes", async () => {
    const tenant = await createTenant("Boutique EUR", "EUR");
    const owner = await createUser(tenant.id, "OWNER");

    const product = await createProduct(tenant.id, owner.id, {
      name: "Café",
      sku: "CAFE",
      price: 4.5,
      stockQty: 0,
      lowStockThreshold: 2,
    });

    assert.equal(product.priceMinor, 450);
    assert.equal(product.stockQty, 0);
    assert.equal(await prisma.stockMovement.count(), 0);
  });

  it("refuse un prix qui dépasse la capacité de la colonne monétaire", async () => {
    const tenant = await createTenant("Boutique EUR", "EUR");
    const owner = await createUser(tenant.id, "OWNER");

    await assertRejectsWith(
      createProduct(tenant.id, owner.id, {
        name: "Produit trop cher",
        sku: "TROP-CHER",
        price: 30_000_000,
        stockQty: 0,
        lowStockThreshold: 1,
      }),
      { code: "VALIDATION_ERROR", status: 400 },
    );
    assert.equal(await prisma.product.count(), 0);
  });

  it("refuse un SKU déjà utilisé dans la boutique", async () => {
    const tenant = await createTenant();
    const owner = await createUser(tenant.id, "OWNER");
    const input = {
      name: "Sucre",
      sku: "SUC-1",
      price: 1800,
      stockQty: 0,
      lowStockThreshold: 5,
    };
    await createProduct(tenant.id, owner.id, input);

    await assertRejectsWith(createProduct(tenant.id, owner.id, input), {
      code: "CONFLICT",
      status: 409,
    });
  });

  it("autorise le même SKU dans deux boutiques différentes", async () => {
    const tenantA = await createTenant("A");
    const tenantB = await createTenant("B");
    const ownerA = await createUser(tenantA.id, "OWNER");
    const ownerB = await createUser(tenantB.id, "OWNER");
    const input = {
      name: "Sucre",
      sku: "SUC-1",
      price: 1800,
      stockQty: 0,
      lowStockThreshold: 5,
    };

    await createProduct(tenantA.id, ownerA.id, input);
    const product = await createProduct(tenantB.id, ownerB.id, input);
    assert.equal(product.sku, "SUC-1");
  });

  it("met à jour le stock par réapprovisionnement", async () => {
    const tenant = await createTenant();
    const owner = await createUser(tenant.id, "OWNER");
    const product = await createProductFixture(tenant.id, { stockQty: 10 });

    const updated = await adjustStock(tenant.id, owner.id, product.id, {
      mode: "restock",
      quantity: 5,
    });

    assert.equal(updated.stockQty, 15);
    const last = await prisma.stockMovement.findFirstOrThrow({
      orderBy: { createdAt: "desc" },
    });
    assertPartialObject(last, { delta: 5, reason: "RESTOCK" });
  });

  it("met à jour le stock par inventaire, y compris à la baisse", async () => {
    const tenant = await createTenant();
    const owner = await createUser(tenant.id, "OWNER");
    const product = await createProductFixture(tenant.id, { stockQty: 10 });

    const updated = await adjustStock(tenant.id, owner.id, product.id, {
      mode: "inventory",
      newQty: 3,
    });

    assert.equal(updated.stockQty, 3);
    const last = await prisma.stockMovement.findFirstOrThrow({
      orderBy: { createdAt: "desc" },
    });
    assertPartialObject(last, { delta: -7, reason: "ADJUSTMENT" });
  });

  it("refuse un inventaire sans changement", async () => {
    const tenant = await createTenant();
    const owner = await createUser(tenant.id, "OWNER");
    const product = await createProductFixture(tenant.id, { stockQty: 10 });

    await assertRejectsWith(
      adjustStock(tenant.id, owner.id, product.id, {
        mode: "inventory",
        newQty: 10,
      }),
      { code: "VALIDATION_ERROR", status: 400 },
    );
    assert.equal(await prisma.stockMovement.count(), 0);
  });

  it("isole produits et mouvements entre boutiques", async () => {
    const tenantA = await createTenant("A");
    const tenantB = await createTenant("B");
    const ownerA = await createUser(tenantA.id, "OWNER");
    const ownerB = await createUser(tenantB.id, "OWNER");
    const product = await createProductFixture(tenantA.id, { stockQty: 7 });

    await assertRejectsWith(getProduct(tenantB.id, product.id), {
      code: "NOT_FOUND",
      status: 404,
    });
    await assertRejectsWith(
      updateProduct(tenantB.id, product.id, { price: 1 }),
      { code: "NOT_FOUND" },
    );
    await assertRejectsWith(
      adjustStock(tenantB.id, ownerB.id, product.id, {
        mode: "restock",
        quantity: 5,
      }),
      { code: "NOT_FOUND" },
    );

    assert.equal((await listProducts(tenantB.id)).length, 0);
    assert.equal((await listProducts(tenantA.id)).length, 1);

    const unchanged = await prisma.product.findUniqueOrThrow({
      where: { id: product.id },
    });
    assert.equal(unchanged.stockQty, 7);
    assert.equal(unchanged.priceMinor, 7500);
    assert.notEqual(ownerA.id, ownerB.id);
  });

  it("filtre la recherche, les produits inactifs et convertit le prix", async () => {
    const tenant = await createTenant("Boutique", "EUR");
    await createUser(tenant.id, "OWNER");
    const cafe = await createProductFixture(tenant.id, {
      name: "Café moulu",
      sku: "CAF-250",
      priceMinor: 230,
    });
    await createProductFixture(tenant.id, {
      name: "Thé",
      sku: "THE-100",
      priceMinor: 90,
      active: false,
    });

    assert.equal((await listProducts(tenant.id)).length, 1);
    assert.equal(
      (await listProducts(tenant.id, { includeInactive: true })).length,
      2,
    );
    assert.equal((await listProducts(tenant.id, { search: "caf" })).length, 1);
    assert.equal((await listProducts(tenant.id, { search: "THE" })).length, 0);

    const updated = await updateProduct(tenant.id, cafe.id, { price: 2.5 });
    assert.equal(updated.priceMinor, 250);
  });

  it("renvoie une erreur de conflit sur un SKU dupliqué à la mise à jour", async () => {
    const tenant = await createTenant();
    await createUser(tenant.id, "OWNER");
    await createProductFixture(tenant.id, { sku: "AAA" });
    const second = await createProductFixture(tenant.id, { sku: "BBB" });

    await assertRejectsWith(updateProduct(tenant.id, second.id, { sku: "AAA" }), {
      code: "CONFLICT",
    });
    assert.equal(
      await prisma.product.count({
        where: { tenantId: tenant.id, sku: "AAA" },
      }),
      1,
    );
  });

  it("refuse un SKU dupliqué même avec une casse différente", async () => {
    const tenant = await createTenant();
    const owner = await createUser(tenant.id, "OWNER");
    await createProductFixture(tenant.id, { sku: "ABC-1" });

    await assertRejectsWith(
      createProduct(tenant.id, owner.id, {
        name: "Doublon",
        sku: "abc-1",
        price: 100,
        stockQty: 0,
        lowStockThreshold: 1,
      }),
      { code: "CONFLICT", status: 409 },
    );
  });
});
