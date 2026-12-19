import { errorResponse, okResponse } from "@/lib/api-utils";
import { requireUser } from "@/lib/auth";
import { NotFoundError } from "@/lib/errors";
import { getSale } from "@/lib/services/sale-service";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const sale = await getSale(user.tenantId, id);
    if (!sale) {
      throw new NotFoundError("Vente introuvable.");
    }
    return okResponse({ sale, currency: user.tenant.currency });
  } catch (error) {
    return errorResponse(error);
  }
}
