import { errorResponse, okResponse, parseBody } from "@/lib/api-utils";
import { assertRole, requireUser } from "@/lib/auth";
import { adjustStock } from "@/lib/services/product-service";
import { stockAdjustSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const user = await requireUser();
    assertRole(user, ["OWNER", "MANAGER"]);
    const { id } = await context.params;
    const input = await parseBody(request, stockAdjustSchema);
    const product = await adjustStock(user.tenantId, user.id, id, input);
    return okResponse({ product });
  } catch (error) {
    return errorResponse(error);
  }
}
