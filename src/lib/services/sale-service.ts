import { Prisma } from "@prisma/client";
import { dashboardCacheKey, invalidateCache } from "../cache";
import { ValidationError } from "../errors";
import { priceSaleLines } from "../domain/sale";
import { prisma } from "../prisma";
import type { CreateSaleInput } from "../validation";

export const saleInclude = {
  items: { orderBy: { position: "asc" as const } },
  user: { select: { id: true, name: true } },
} satisfies Prisma.SaleInclude;

export type SaleWithDetails = Prisma.SaleGetPayload<{
  include: typeof saleInclude;
}>;

async function findSaleByClientId(
  tenantId: string,
  clientId: string,
): Promise<SaleWithDetails | null> {
  return prisma.sale.findUnique({
    where: { tenantId_clientId: { tenantId, clientId } },
    include: saleInclude,
  });
}

export type CreateSaleResult = {
  sale: SaleWithDetails;
  created: boolean;
};

/**
 * Crée une vente de façon idempotente.
 *
 * - Les prix et totaux sont recalculés à partir des produits de la boutique.
 * - Une vente déjà connue pour ce couple (boutique, clientId) est renvoyée
 *   telle quelle, sans nouvelle écriture.
 * - Le stock baisse via des mouvements de stock dans la même transaction.
 */
export async function createSale(
  tenantId: string,
  userId: string,
  input: CreateSaleInput,
): Promise<CreateSaleResult> {
  const existing = await findSaleByClientId(tenantId, input.clientId);
  if (existing) {
    return { sale: existing, created: false };
  }

  const now = new Date();
  const maxFuture = now.getTime() + 5 * 60 * 1000;
  const occurredAt =
    input.occurredAt && input.occurredAt.getTime() <= maxFuture
      ? input.occurredAt
      : now;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const alreadyThere = await tx.sale.findUnique({
        where: { tenantId_clientId: { tenantId, clientId: input.clientId } },
        include: saleInclude,
      });
      if (alreadyThere) {
        return { sale: alreadyThere, created: false };
      }

      const productIds = [...new Set(input.items.map((item) => item.productId))];
      const products = await tx.product.findMany({
        where: { tenantId, id: { in: productIds } },
        select: { id: true, name: true, sku: true, priceMinor: true },
      });

      const priced = priceSaleLines(input.items, products);
      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
        select: { currency: true },
      });
      if (!tenant) {
        throw new ValidationError("Boutique introuvable.");
      }

      const sale = await tx.sale.create({
        data: {
          tenantId,
          userId,
          clientId: input.clientId,
          paymentMethod: input.paymentMethod,
          currency: tenant.currency,
          totalMinor: priced.totalMinor,
          occurredAt,
          items: {
            create: priced.lines.map((line, index) => ({
              ...line,
              position: index,
            })),
          },
        },
        include: saleInclude,
      });

      for (const line of priced.lines) {
        await tx.product.update({
          where: { id: line.productId },
          data: { stockQty: { decrement: line.quantity } },
        });
        await tx.stockMovement.create({
          data: {
            tenantId,
            productId: line.productId,
            userId,
            saleId: sale.id,
            delta: -line.quantity,
            reason: "SALE",
          },
        });
      }

      return { sale, created: true };
    });

    if (result.created) {
      await invalidateCache([dashboardCacheKey(tenantId)]);
    }
    return result;
  } catch (error) {
    // Deux synchronisations simultanées du même encaissement : la contrainte
    // unique (tenantId, clientId) départage les deux transactions.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const winner = await findSaleByClientId(tenantId, input.clientId);
      if (winner) {
        return { sale: winner, created: false };
      }
    }
    throw error;
  }
}

export async function listSales(
  tenantId: string,
  options: { from?: Date; to?: Date; limit?: number } = {},
): Promise<SaleWithDetails[]> {
  return prisma.sale.findMany({
    where: {
      tenantId,
      ...(options.from || options.to
        ? {
            occurredAt: {
              ...(options.from ? { gte: options.from } : {}),
              ...(options.to ? { lte: options.to } : {}),
            },
          }
        : {}),
    },
    orderBy: { occurredAt: "desc" },
    take: options.limit ?? 100,
    include: saleInclude,
  });
}

export async function getSale(
  tenantId: string,
  saleId: string,
): Promise<SaleWithDetails | null> {
  return prisma.sale.findFirst({
    where: { id: saleId, tenantId },
    include: saleInclude,
  });
}
