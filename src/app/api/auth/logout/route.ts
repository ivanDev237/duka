import { errorResponse, okResponse } from "@/lib/api-utils";
import { clearSessionCookie, getSessionToken } from "@/lib/auth";
import { logout } from "@/lib/services/auth-service";

export async function POST() {
  try {
    const token = await getSessionToken();
    if (token) {
      await logout(token);
    }
    await clearSessionCookie();
    return okResponse({ success: true });
  } catch (error) {
    return errorResponse(error);
  }
}
