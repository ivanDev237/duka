import "dotenv/config";
import { randomUUID } from "node:crypto";
import { closeRedis } from "../src/lib/cache";
import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/services/auth-service";
import { createProduct } from "../src/lib/services/product-service";
import { createSale } from "../src/lib/services/sale-service";
import type { PaymentMethod } from "@prisma/client";

const DEMO_PASSWORD = "duka1234";

type SeedProduct = {
  name: string;
  sku: string;
  price: number;
  stockQty: number;
  lowStockThreshold?: number;
};

const MLIMANI_PRODUCTS: SeedProduct[] = [
  { name: "Riz parfumé 5 kg", sku: "RIZ-5", price: 7500, stockQty: 24, lowStockThreshold: 6 },
  { name: "Riz ordinaire 25 kg", sku: "RIZ-25", price: 32000, stockQty: 6, lowStockThreshold: 3 },
  { name: "Farine de blé 1 kg", sku: "FAR-1", price: 1000, stockQty: 40, lowStockThreshold: 10 },
  { name: "Huile végétale 1 L", sku: "HUI-1", price: 2500, stockQty: 18, lowStockThreshold: 6 },
  { name: "Sucre 1 kg", sku: "SUC-1", price: 1800, stockQty: 4, lowStockThreshold: 8 },
  { name: "Lait en poudre 400 g", sku: "LAI-400", price: 2800, stockQty: 12, lowStockThreshold: 4 },
  { name: "Café moulu 250 g", sku: "CAF-250", price: 2300, stockQty: 9, lowStockThreshold: 4 },
  { name: "Thé séché 100 g", sku: "THE-100", price: 900, stockQty: 30, lowStockThreshold: 6 },
  { name: "Savon de Marseille", sku: "SAV-500", price: 500, stockQty: 60, lowStockThreshold: 12 },
  { name: "Détergent 1 kg", sku: "DET-1", price: 2600, stockQty: 10, lowStockThreshold: 4 },
  { name: "Pâtes alimentaires 500 g", sku: "PAT-500", price: 800, stockQty: 35, lowStockThreshold: 8 },
  { name: "Lentilles 1 kg", sku: "LEN-1", price: 2000, stockQty: 14, lowStockThreshold: 5 },
  { name: "Haricots 1 kg", sku: "HAR-1", price: 1900, stockQty: 3, lowStockThreshold: 5 },
  { name: "Poisson séché 250 g", sku: "POI-250", price: 3500, stockQty: 7, lowStockThreshold: 3 },
  { name: "Massalé 100 g", sku: "MAS-100", price: 1200, stockQty: 20, lowStockThreshold: 5 },
  { name: "Eau minérale 1,5 L", sku: "EAU-15", price: 600, stockQty: 48, lowStockThreshold: 12 },
  { name: "Boisson gazeuse 33 cl", sku: "BOI-33", price: 500, stockQty: 72, lowStockThreshold: 24 },
  { name: "Jus local 1 L", sku: "JUS-1", price: 1500, stockQty: 16, lowStockThreshold: 5 },
  { name: "Biscuits 250 g", sku: "BIS-250", price: 500, stockQty: 25, lowStockThreshold: 6 },
  { name: "Concentré de tomate 200 g", sku: "TOM-200", price: 700, stockQty: 22, lowStockThreshold: 6 },
  { name: "Oignons 1 kg", sku: "OIG-1", price: 900, stockQty: 11, lowStockThreshold: 4 },
  { name: "Pommes de terre 1 kg", sku: "POM-1", price: 1100, stockQty: 15, lowStockThreshold: 5 },
  { name: "Bananes 1 kg", sku: "BAN-1", price: 700, stockQty: 8, lowStockThreshold: 4 },
  { name: "Piles AA (la paire)", sku: "PIL-AA", price: 600, stockQty: 26, lowStockThreshold: 8 },
  { name: "Cahier 200 pages", sku: "CAH-200", price: 900, stockQty: 18, lowStockThreshold: 5 },
  { name: "Stylo bille", sku: "STY-1", price: 150, stockQty: 50, lowStockThreshold: 10 },
  { name: "Moustiquaire 1 place", sku: "MOU-1", price: 8500, stockQty: 2, lowStockThreshold: 2 },
];

const MORONI_PRODUCTS: SeedProduct[] = [
  { name: "Farine de manioc 1 kg", sku: "MAN-1", price: 1100, stockQty: 25, lowStockThreshold: 6 },
  { name: "Noix de coco (unité)", sku: "COC-1", price: 350, stockQty: 40, lowStockThreshold: 10 },
  { name: "Vanille 10 g", sku: "VAN-10", price: 2500, stockQty: 8, lowStockThreshold: 3 },
  { name: "Clous de girofle 50 g", sku: "GIR-50", price: 1800, stockQty: 10, lowStockThreshold: 3 },
  { name: "Ylang-ylang 10 ml", sku: "YLA-10", price: 4500, stockQty: 4, lowStockThreshold: 2 },
];

async function seedTenant(
  tenantName: string,
  users: { email: string; name: string; role: "OWNER" | "MANAGER" | "CASHIER" }[],
  products: SeedProduct[],
) {
  const tenant = await prisma.tenant.create({
    data: { name: tenantName, currency: "KMF" },
  });

  const createdUsers = [];
  for (const user of users) {
    createdUsers.push(
      await prisma.user.create({
        data: {
          tenantId: tenant.id,
          email: user.email,
          name: user.name,
          role: user.role,
          passwordHash: await hashPassword(DEMO_PASSWORD),
        },
      }),
    );
  }

  const createdProducts = [];
  for (const product of products) {
    createdProducts.push(
      await createProduct(tenant.id, createdUsers[0].id, {
        name: product.name,
        sku: product.sku,
        price: product.price,
        stockQty: product.stockQty,
        lowStockThreshold: product.lowStockThreshold ?? 5,
      }),
    );
  }

  return { tenant, users: createdUsers, products: createdProducts };
}

async function main() {
  console.log("Nettoyage des données de démonstration...");
  await prisma.stockMovement.deleteMany();
  await prisma.saleItem.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.session.deleteMany();
  await prisma.product.deleteMany();
  await prisma.user.deleteMany();
  await prisma.tenant.deleteMany();

  const mlimani = await seedTenant(
    "Boutique Mlimani",
    [
      { email: "patron@duka.demo", name: "Saïd Abdou", role: "OWNER" },
      { email: "gerant@duka.demo", name: "Fatima Soilihi", role: "MANAGER" },
      { email: "caisse@duka.demo", name: "Nassur Madi", role: "CASHIER" },
    ],
    MLIMANI_PRODUCTS,
  );

  const moroni = await seedTenant(
    "Épicerie Moroni Centre",
    [
      { email: "patron2@duka.demo", name: "Amina Bacar", role: "OWNER" },
      { email: "caisse2@duka.demo", name: "Youssouf Ali", role: "CASHIER" },
    ],
    MORONI_PRODUCTS,
  );

  const cashier = mlimani.users.find((user) => user.role === "CASHIER")!;
  const manager = mlimani.users.find((user) => user.role === "MANAGER")!;
  const bySku = (sku: string) =>
    mlimani.products.find((product) => product.sku === sku)!;

  type SeedSale = {
    paymentMethod: PaymentMethod;
    minutesAgo: number;
    items: { sku: string; quantity: number }[];
    userId?: string;
  };

  const sales: SeedSale[] = [
    {
      paymentMethod: "CASH",
      minutesAgo: 35,
      items: [
        { sku: "RIZ-5", quantity: 2 },
        { sku: "SUC-1", quantity: 1 },
        { sku: "HUI-1", quantity: 1 },
      ],
    },
    {
      paymentMethod: "MOBILE_MONEY",
      minutesAgo: 70,
      items: [
        { sku: "LAI-400", quantity: 2 },
        { sku: "CAF-250", quantity: 1 },
        { sku: "BIS-250", quantity: 3 },
      ],
    },
    {
      paymentMethod: "CASH",
      minutesAgo: 120,
      items: [
        { sku: "EAU-15", quantity: 6 },
        { sku: "BOI-33", quantity: 4 },
      ],
    },
    {
      paymentMethod: "CASH",
      minutesAgo: 230,
      userId: manager.id,
      items: [
        { sku: "SAV-500", quantity: 5 },
        { sku: "DET-1", quantity: 1 },
        { sku: "PAT-500", quantity: 4 },
      ],
    },
    {
      paymentMethod: "MOBILE_MONEY",
      minutesAgo: 24 * 60 + 90,
      items: [
        { sku: "RIZ-25", quantity: 1 },
        { sku: "HUI-1", quantity: 2 },
      ],
    },
    {
      paymentMethod: "CASH",
      minutesAgo: 24 * 60 + 240,
      items: [{ sku: "THE-100", quantity: 4 }],
    },
  ];

  for (const sale of sales) {
    const occurredAt = new Date(Date.now() - sale.minutesAgo * 60 * 1000);
    await createSale(mlimani.tenant.id, sale.userId ?? cashier.id, {
      clientId: randomUUID(),
      paymentMethod: sale.paymentMethod,
      occurredAt,
      items: sale.items.map((item) => ({
        productId: bySku(item.sku).id,
        quantity: item.quantity,
      })),
    });
  }

  const moroniCashier = moroni.users.find((user) => user.role === "CASHIER")!;
  await createSale(moroni.tenant.id, moroniCashier.id, {
    clientId: randomUUID(),
    paymentMethod: "CASH",
    occurredAt: new Date(Date.now() - 45 * 60 * 1000),
    items: [
      { productId: moroni.products[0].id, quantity: 2 },
      { productId: moroni.products[1].id, quantity: 3 },
    ],
  });

  console.log("Données de démonstration créées :");
  console.log(`- ${mlimani.tenant.name} : ${mlimani.products.length} produits, ${sales.length + 1} ventes`);
  console.log(`- ${moroni.tenant.name} : ${moroni.products.length} produits`);
  console.log(`- Comptes : patron@duka.demo / gerant@duka.demo / caisse@duka.demo`);
  console.log(`- Mot de passe (démo) : ${DEMO_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await closeRedis();
  });
