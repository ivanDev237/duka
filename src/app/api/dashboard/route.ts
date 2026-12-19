import { errorResponse, okResponse } from "@/lib/api-utils";
import { requireUser } from "@/lib/auth";
import { getDashboard } from "@/lib/services/reporting-service";

export async function GET() {
  try {
    const user = await requireUser();
    const dashboard = await getDashboard(user.tenantId);
    return okResponse(dashboard);
  } catch (error) {
    return errorResponse(error);
  }
}
