import { cached, dashboardCacheKey } from "../cache";
import { dayRangeInTimeZone } from "../domain/day";
import { isLowStock } from "../domain/stock";
import { prisma } from "../prisma";
import { saleInclude } from "./sale-service";

export type DashboardData = {
  shop: { name: string; currency: string };
  day: { start: string; end: string };
  salesToday: { count: number; totalMinor: number };
  productCount: number;
  lowStockCount: number;
  lowStock: {
    id: string;
    name: string;
    sku: string;
    stockQty: number;
    lowStockThreshold: number;
  }[];
  stockValueMinor: number;
  recentSales: Awaited<ReturnType<typeof loadRecentSales>>;
};

async function loadRecentSales(tenantId: string) {
  return prisma.sale.findMany({
    where: { tenantId },
    orderBy: { occurredAt: "desc" },
    take: 5,
    include: saleInclude,
  });
}

export async function getDashboard(
  tenantId: string,
  now = new Date(),
): Promise<DashboardData> {
  return cached(dashboardCacheKey(tenantId), 30, async () => {
    const { start, end } = dayRangeInTimeZone(now);

    const [aggregate, products, recentSales, tenant] = await Promise.all([
      prisma.sale.aggregate({
        where: { tenantId, occurredAt: { gte: start, lt: end } },
        _sum: { totalMinor: true },
        _count: { _all: true },
      }),
      prisma.product.findMany({
        where: { tenantId, active: true },
        select: {
          id: true,
          name: true,
          sku: true,
          stockQty: true,
          lowStockThreshold: true,
          priceMinor: true,
        },
        orderBy: { name: "asc" },
      }),
      loadRecentSales(tenantId),
      prisma.tenant.findUniqueOrThrow({
        where: { id: tenantId },
        select: { name: true, currency: true },
      }),
    ]);

    const lowStock = products.filter(isLowStock).slice(0, 8);
    const stockValueMinor = products.reduce(
      (total, product) =>
        total + Math.max(product.stockQty, 0) * product.priceMinor,
      0,
    );

    return {
      shop: { name: tenant.name, currency: tenant.currency },
      day: { start: start.toISOString(), end: end.toISOString() },
      salesToday: {
        count: aggregate._count._all,
        totalMinor: aggregate._sum.totalMinor ?? 0,
      },
      productCount: products.length,
      lowStockCount: products.filter(isLowStock).length,
      lowStock: lowStock.map((product) => ({
        id: product.id,
        name: product.name,
        sku: product.sku,
        stockQty: product.stockQty,
        lowStockThreshold: product.lowStockThreshold,
      })),
      stockValueMinor,
      recentSales,
    };
  });
}
