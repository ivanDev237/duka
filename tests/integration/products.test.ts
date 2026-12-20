import { beforeEach, describe, expect, it } from "vitest";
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

    expect(product.sku).toBe("RIZ-5");
    expect(product.priceMinor).toBe(7500);
    expect(product.stockQty).toBe(12);

    const movements = await prisma.stockMovement.findMany();
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({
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

    expect(product.priceMinor).toBe(450);
    expect(product.stockQty).toBe(0);
    expect(await prisma.stockMovement.count()).toBe(0);
  });

  it("refuse un prix qui dépasse la capacité de la colonne monétaire", async () => {
    const tenant = await createTenant("Boutique EUR", "EUR");
    const owner = await createUser(tenant.id, "OWNER");

    await expect(
      createProduct(tenant.id, owner.id, {
        name: "Produit trop cher",
        sku: "TROP-CHER",
        price: 30_000_000,
        stockQty: 0,
        lowStockThreshold: 1,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });
    expect(await prisma.product.count()).toBe(0);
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

    await expect(
      createProduct(tenant.id, owner.id, input),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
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
    await expect(
      createProduct(tenantB.id, ownerB.id, input),
    ).resolves.toMatchObject({ sku: "SUC-1" });
  });

  it("met à jour le stock par réapprovisionnement", async () => {
    const tenant = await createTenant();
    const owner = await createUser(tenant.id, "OWNER");
    const product = await createProductFixture(tenant.id, { stockQty: 10 });

    const updated = await adjustStock(tenant.id, owner.id, product.id, {
      mode: "restock",
      quantity: 5,
    });

    expect(updated.stockQty).toBe(15);
    const last = await prisma.stockMovement.findFirstOrThrow({
      orderBy: { createdAt: "desc" },
    });
    expect(last).toMatchObject({ delta: 5, reason: "RESTOCK" });
  });

  it("met à jour le stock par inventaire, y compris à la baisse", async () => {
    const tenant = await createTenant();
    const owner = await createUser(tenant.id, "OWNER");
    const product = await createProductFixture(tenant.id, { stockQty: 10 });

    const updated = await adjustStock(tenant.id, owner.id, product.id, {
      mode: "inventory",
      newQty: 3,
    });

    expect(updated.stockQty).toBe(3);
    const last = await prisma.stockMovement.findFirstOrThrow({
      orderBy: { createdAt: "desc" },
    });
    expect(last).toMatchObject({ delta: -7, reason: "ADJUSTMENT" });
  });

  it("refuse un inventaire sans changement", async () => {
    const tenant = await createTenant();
    const owner = await createUser(tenant.id, "OWNER");
    const product = await createProductFixture(tenant.id, { stockQty: 10 });

    await expect(
      adjustStock(tenant.id, owner.id, product.id, {
        mode: "inventory",
        newQty: 10,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });
    expect(await prisma.stockMovement.count()).toBe(0);
  });

  it("isole produits et mouvements entre boutiques", async () => {
    const tenantA = await createTenant("A");
    const tenantB = await createTenant("B");
    const ownerA = await createUser(tenantA.id, "OWNER");
    const ownerB = await createUser(tenantB.id, "OWNER");
    const product = await createProductFixture(tenantA.id, { stockQty: 7 });

    await expect(getProduct(tenantB.id, product.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
      status: 404,
    });
    await expect(
      updateProduct(tenantB.id, product.id, { price: 1 }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      adjustStock(tenantB.id, ownerB.id, product.id, {
        mode: "restock",
        quantity: 5,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    expect(await listProducts(tenantB.id)).toHaveLength(0);
    expect(await listProducts(tenantA.id)).toHaveLength(1);

    const unchanged = await prisma.product.findUniqueOrThrow({
      where: { id: product.id },
    });
    expect(unchanged.stockQty).toBe(7);
    expect(unchanged.priceMinor).toBe(7500);
    expect(ownerA.id).not.toBe(ownerB.id);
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

    expect(await listProducts(tenant.id)).toHaveLength(1);
    expect(await listProducts(tenant.id, { includeInactive: true })).toHaveLength(2);
    expect(await listProducts(tenant.id, { search: "caf" })).toHaveLength(1);
    expect(await listProducts(tenant.id, { search: "THE" })).toHaveLength(0);

    const updated = await updateProduct(tenant.id, cafe.id, { price: 2.5 });
    expect(updated.priceMinor).toBe(250);
  });

  it("renvoie une erreur de conflit sur un SKU dupliqué à la mise à jour", async () => {
    const tenant = await createTenant();
    await createUser(tenant.id, "OWNER");
    await createProductFixture(tenant.id, { sku: "AAA" });
    const second = await createProductFixture(tenant.id, { sku: "BBB" });

    await expect(
      updateProduct(tenant.id, second.id, { sku: "AAA" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(
      await prisma.product.count({ where: { tenantId: tenant.id, sku: "AAA" } }),
    ).toBe(1);
  });

  it("refuse un SKU dupliqué même avec une casse différente", async () => {
    const tenant = await createTenant();
    const owner = await createUser(tenant.id, "OWNER");
    await createProductFixture(tenant.id, { sku: "ABC-1" });

    await expect(
      createProduct(tenant.id, owner.id, {
        name: "Doublon",
        sku: "abc-1",
        price: 100,
        stockQty: 0,
        lowStockThreshold: 1,
      }),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
  });
});
