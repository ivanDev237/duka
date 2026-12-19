import { errorResponse, okResponse, parseBody, parseQuery } from "@/lib/api-utils";
import { requireUser } from "@/lib/auth";
import { createSale, listSales } from "@/lib/services/sale-service";
import { logger } from "@/lib/logger";
import { createSaleSchema, listSalesQuerySchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const query = parseQuery(request, listSalesQuerySchema);
    const sales = await listSales(user.tenantId, {
      from: query.from,
      to: query.to,
      limit: query.limit,
    });
    return okResponse({ sales, currency: user.tenant.currency });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const input = await parseBody(request, createSaleSchema);
    const result = await createSale(user.tenantId, user.id, input);

    if (result.created) {
      logger.info("sale.created", {
        saleId: result.sale.id,
        tenantId: user.tenantId,
        userId: user.id,
        totalMinor: result.sale.totalMinor,
        offline: input.occurredAt !== undefined,
      });
    } else {
      logger.info("sale.replayed", {
        saleId: result.sale.id,
        tenantId: user.tenantId,
        clientId: input.clientId,
      });
    }

    return okResponse(result, result.created ? 201 : 200);
  } catch (error) {
    return errorResponse(error);
  }
}
