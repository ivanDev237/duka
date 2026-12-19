import { errorResponse, okResponse, parseBody } from "@/lib/api-utils";
import { assertRole, requireUser } from "@/lib/auth";
import { getProduct, updateProduct } from "@/lib/services/product-service";
import { updateProductSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const product = await getProduct(user.tenantId, id);
    return okResponse({ product, currency: user.tenant.currency });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const user = await requireUser();
    assertRole(user, ["OWNER", "MANAGER"]);
    const { id } = await context.params;
    const input = await parseBody(request, updateProductSchema);
    const product = await updateProduct(user.tenantId, id, input);
    return okResponse({ product });
  } catch (error) {
    return errorResponse(error);
  }
}
