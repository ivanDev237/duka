import type { Role } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/services/auth-service";

export const TEST_PASSWORD = "mot-de-passe-test";

export async function resetDatabase(): Promise<void> {
  await prisma.stockMovement.deleteMany();
  await prisma.saleItem.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.session.deleteMany();
  await prisma.product.deleteMany();
  await prisma.user.deleteMany();
  await prisma.tenant.deleteMany();
}

export async function createTenant(name = "Boutique de test", currency = "KMF") {
  return prisma.tenant.create({ data: { name, currency } });
}

export async function createUser(
  tenantId: string,
  role: Role,
  overrides: { email?: string; name?: string } = {},
) {
  const suffix = randomUUID().slice(0, 8);
  return prisma.user.create({
    data: {
      tenantId,
      email: overrides.email ?? `${role.toLowerCase()}-${suffix}@test.local`,
      name: overrides.name ?? `Utilisateur ${role}`,
      role,
      passwordHash: await hashPassword(TEST_PASSWORD),
    },
  });
}

export async function createProductFixture(
  tenantId: string,
  overrides: {
    name?: string;
    sku?: string;
    priceMinor?: number;
    stockQty?: number;
    lowStockThreshold?: number;
    active?: boolean;
  } = {},
) {
  return prisma.product.create({
    data: {
      tenantId,
      name: overrides.name ?? "Riz 5 kg",
      sku: overrides.sku ?? `SKU-${randomUUID().slice(0, 6)}`,
      priceMinor: overrides.priceMinor ?? 7500,
      stockQty: overrides.stockQty ?? 10,
      lowStockThreshold: overrides.lowStockThreshold ?? 3,
      active: overrides.active ?? true,
    },
  });
}
