import { errorResponse, okResponse } from "@/lib/api-utils";
import { requireUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await requireUser();
    return okResponse({ user });
  } catch (error) {
    return errorResponse(error);
  }
}
