import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getCurrentSession, type SessionUser } from "@/lib/auth";
import { DuplicateInvoiceError, NotFoundError } from "@/lib/bill-service";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { InvalidTransitionError, PermissionDeniedError } from "@/lib/rbac";

export function enforceApiRateLimit(
  request: Request,
  bucket: string,
  maxRequests: number,
  windowMs: number,
): NextResponse | null {
  const clientId = getClientIdentifier(request);
  const result = checkRateLimit(bucket, clientId, maxRequests, windowMs);
  if (!result.allowed) {
    return NextResponse.json(
      {
        error: "Rate limit exceeded. Please wait before retrying.",
        retryAfterSeconds: result.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(result.retryAfterSeconds),
        },
      },
    );
  }
  return null;
}

export async function requireAuthenticatedSession(): Promise<
  { session: SessionUser; errorResponse?: never } | { session?: never; errorResponse: NextResponse }
> {
  const session = await getCurrentSession();
  if (!session) {
    return {
      errorResponse: NextResponse.json(
        { error: "Authentication required. Please sign in to ClearLedger." },
        { status: 401 },
      ),
    };
  }
  return { session };
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        issues: error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 },
    );
  }
  if (error instanceof PermissionDeniedError) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }
  if (error instanceof InvalidTransitionError || error instanceof DuplicateInvoiceError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  if (error instanceof NotFoundError) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }
  if (error instanceof Error) {
    const isClientInput =
      error.message.startsWith("Invalid monetary amount") ||
      error.message.startsWith("Monetary amount") ||
      error.message.includes("decimal places");
    if (isClientInput) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
  }
  console.error("[ClearLedger API Error]", error);
  return NextResponse.json(
    { error: "Internal server error." },
    { status: 500 },
  );
}
