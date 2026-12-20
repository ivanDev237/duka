import { NextResponse } from "next/server";
import { errorResponse, okResponse, parseBody } from "@/lib/api-utils";
import { setSessionCookieAsync } from "@/lib/auth";
import { UnauthorizedError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { checkRateLimit } from "@/lib/rate-limit";
import { login } from "@/lib/services/auth-service";
import { loginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const body = await parseBody(request, loginSchema);
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "local";

    const [rate, accountRate] = await Promise.all([
      checkRateLimit(`login:${ip}`, 10, 60),
      checkRateLimit(`login:email:${body.email}`, 10, 60),
    ]);
    if (!rate.allowed || !accountRate.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: "Trop de tentatives de connexion. Réessayez dans un instant.",
          },
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(
              Math.max(rate.retryAfterSeconds, accountRate.retryAfterSeconds),
            ),
          },
        },
      );
    }

    const result = await login(body.email, body.password);
    if (!result) {
      throw new UnauthorizedError("Email ou mot de passe incorrect.");
    }

    await setSessionCookieAsync(result.token, result.expiresAt);
    logger.info("auth.login", { userId: result.user.id, tenantId: result.user.tenantId });

    return okResponse({ user: result.user });
  } catch (error) {
    return errorResponse(error);
  }
}
