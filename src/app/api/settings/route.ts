import { errorResponse, okResponse, parseBody } from "@/lib/api-utils";
import { assertRole, requireUser } from "@/lib/auth";
import { getSettings, updateShopName } from "@/lib/services/settings-service";
import { settingsSchema } from "@/lib/validation";

export async function GET() {
  try {
    const user = await requireUser();
    const settings = await getSettings(user.tenantId);
    return okResponse({ settings });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    assertRole(user, ["OWNER"]);
    const input = await parseBody(request, settingsSchema);
    const tenant = await updateShopName(user.tenantId, input.name);
    return okResponse({ tenant });
  } catch (error) {
    return errorResponse(error);
  }
}
