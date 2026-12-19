import { errorResponse, okResponse, parseBody } from "@/lib/api-utils";
import { assertRole, requireUser } from "@/lib/auth";
import { createProduct, listProducts } from "@/lib/services/product-service";
import { createProductSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const params = new URL(request.url).searchParams;
    const search = params.get("search") ?? undefined;
    const includeInactive =
      params.get("includeInactive") === "1" || params.get("includeInactive") === "true";

    const products = await listProducts(user.tenantId, {
      search,
      // Seuls le propriétaire et le gérant voient les produits désactivés.
      includeInactive:
        includeInactive && (user.role === "OWNER" || user.role === "MANAGER"),
    });

    return okResponse({ products, currency: user.tenant.currency });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    assertRole(user, ["OWNER", "MANAGER"]);
    const input = await parseBody(request, createProductSchema);
    const product = await createProduct(user.tenantId, user.id, input);
    return okResponse({ product }, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
