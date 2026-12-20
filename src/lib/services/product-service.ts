import { Prisma } from "@prisma/client";
import { dashboardCacheKey, invalidateCache } from "../cache";
import { ConflictError, NotFoundError, ValidationError } from "../errors";
import { adjustmentDelta } from "../domain/stock";
import { toMinor } from "../domain/money";
import type {
  CreateProductInput,
  StockAdjustInput,
  UpdateProductInput,
} from "../validation";
import { prisma } from "../prisma";

function priceToMinor(price: number, currency: string): number {
  try {
    return toMinor(price, currency);
  } catch {
    throw new ValidationError("Prix hors limites pour cette devise.", { price });
  }
}

function isUniqueSkuError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export async function listProducts(
  tenantId: string,
  options: { search?: string; includeInactive?: boolean } = {},
) {
  const search = options.search?.trim();

  return prisma.product.findMany({
    where: {
      tenantId,
      ...(options.includeInactive ? {} : { active: true }),
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { sku: { contains: search } },
            ],
          }
        : {}),
    },
    orderBy: { name: "asc" },
  });
}

export async function getProduct(tenantId: string, productId: string) {
  const product = await prisma.product.findFirst({
    where: { id: productId, tenantId },
  });
  if (!product) {
    throw new NotFoundError("Produit introuvable.");
  }
  return product;
}

export async function createProduct(
  tenantId: string,
  actorId: string,
  input: CreateProductInput,
) {
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
  if (!tenant) {
    throw new NotFoundError("Boutique introuvable.");
  }

  try {
    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          tenantId,
          name: input.name,
          sku: input.sku.toUpperCase(),
          priceMinor: priceToMinor(input.price, tenant.currency),
          stockQty: input.stockQty,
          lowStockThreshold: input.lowStockThreshold,
        },
      });

      if (input.stockQty > 0) {
        await tx.stockMovement.create({
          data: {
            tenantId,
            productId: created.id,
            userId: actorId,
            delta: input.stockQty,
            reason: "RESTOCK",
          },
        });
      }

      return created;
    });

    await invalidateCache([dashboardCacheKey(tenantId)]);
    return product;
  } catch (error) {
    if (isUniqueSkuError(error)) {
      throw new ConflictError("Un produit avec ce SKU existe déjà.", {
        sku: input.sku,
      });
    }
    throw error;
  }
}

export async function updateProduct(
  tenantId: string,
  productId: string,
  input: UpdateProductInput,
) {
  const product = await getProduct(tenantId, productId);
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
  if (!tenant) {
    throw new NotFoundError("Boutique introuvable.");
  }

  try {
    const updated = await prisma.product.update({
      where: { id: product.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.sku !== undefined ? { sku: input.sku.toUpperCase() } : {}),
        ...(input.price !== undefined
          ? { priceMinor: priceToMinor(input.price, tenant.currency) }
          : {}),
        ...(input.lowStockThreshold !== undefined
          ? { lowStockThreshold: input.lowStockThreshold }
          : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
      },
    });
    await invalidateCache([dashboardCacheKey(tenantId)]);
    return updated;
  } catch (error) {
    if (isUniqueSkuError(error)) {
      throw new ConflictError("Un produit avec ce SKU existe déjà.", {
        sku: input.sku,
      });
    }
    throw error;
  }
}

export async function adjustStock(
  tenantId: string,
  actorId: string,
  productId: string,
  input: StockAdjustInput,
) {
  const updated = await prisma.$transaction(async (tx) => {
    const product = await tx.product.findFirst({
      where: { id: productId, tenantId },
    });
    if (!product) {
      throw new NotFoundError("Produit introuvable.");
    }

    const delta =
      input.mode === "restock"
        ? input.quantity
        : adjustmentDelta(product.stockQty, input.newQty);

    if (delta === 0) {
      throw new ValidationError("Le stock est déjà à cette valeur.");
    }

    const next = await tx.product.update({
      where: { id: product.id },
      data: { stockQty: { increment: delta } },
    });

    await tx.stockMovement.create({
      data: {
        tenantId,
        productId: product.id,
        userId: actorId,
        delta,
        reason: input.mode === "restock" ? "RESTOCK" : "ADJUSTMENT",
      },
    });

    return next;
  });

  await invalidateCache([dashboardCacheKey(tenantId)]);
  return updated;
}
