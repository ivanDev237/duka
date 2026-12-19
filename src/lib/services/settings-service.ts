import { dashboardCacheKey, invalidateCache } from "../cache";
import { NotFoundError } from "../errors";
import { isSupportedCurrency } from "../domain/money";
import { prisma } from "../prisma";

export async function getSettings(tenantId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      id: true,
      name: true,
      currency: true,
      users: {
        select: { id: true, name: true, email: true, role: true },
        orderBy: { name: "asc" },
      },
    },
  });
  if (!tenant) {
    throw new NotFoundError("Boutique introuvable.");
  }
  return tenant;
}

export async function updateShopName(tenantId: string, name: string) {
  const tenant = await prisma.tenant.update({
    where: { id: tenantId },
    data: { name },
    select: { id: true, name: true, currency: true },
  });
  await invalidateCache([dashboardCacheKey(tenantId)]);
  return tenant;
}

export function supportedCurrency(currency: string): boolean {
  return isSupportedCurrency(currency);
}
