import { NextResponse } from "next/server";
import { pingRedis } from "@/lib/cache";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  let database: "ok" | "error" = "ok";
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (error) {
    database = "error";
    logger.error("health.db_error", {
      error: error instanceof Error ? error.message : String(error),
    });
  }

  const redis = await pingRedis();
  const healthy = database === "ok" && redis !== "error";

  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      checks: { database, redis },
      time: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 },
  );
}
