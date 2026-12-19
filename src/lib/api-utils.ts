import { NextResponse } from "next/server";
import { ZodError, type ZodType, type z } from "zod";
import { AppError, ValidationError } from "./errors";
import { logger } from "./logger";

export function okResponse<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function errorResponse(error: unknown) {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details !== undefined ? { details: error.details } : {}),
        },
      },
      { status: error.status },
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Données invalides.",
          details: error.issues,
        },
      },
      { status: 400 },
    );
  }

  logger.error("api.unhandled_error", {
    error: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
  });

  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: "Erreur interne du serveur." } },
    { status: 500 },
  );
}

export async function parseBody<S extends ZodType>(
  request: Request,
  schema: S,
): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new ValidationError("Corps de requête JSON invalide.");
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new ValidationError("Données invalides.", result.error.issues);
  }
  return result.data;
}

export function parseQuery<S extends ZodType>(
  request: Request,
  schema: S,
): z.infer<S> {
  const params = new URL(request.url).searchParams;
  const raw = Object.fromEntries(params.entries());
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new ValidationError("Paramètres invalides.", result.error.issues);
  }
  return result.data;
}
