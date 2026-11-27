import { NextResponse } from "next/server";
import { BILL_SOURCES, BILL_STATUSES, type BillSource, type BillStatus } from "@/db/schema";
import {
  enforceApiRateLimit,
  handleApiError,
  requireAuthenticatedSession,
} from "@/lib/api-helpers";
import { sessionUserToActor } from "@/lib/auth";
import { createBillRecord, listBillsInWorkspace } from "@/lib/bill-service";
import { createBillInputSchema } from "@/lib/validation";

export async function GET(request: Request) {
  const rateLimited = enforceApiRateLimit(request, "api_bills_read", 120, 60 * 1000);
  if (rateLimited) return rateLimited;

  const auth = await requireAuthenticatedSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const url = new URL(request.url);
    const rawStatus = url.searchParams.get("status");
    const rawSource = url.searchParams.get("source");
    const status =
      rawStatus && (BILL_STATUSES as readonly string[]).includes(rawStatus)
        ? (rawStatus as BillStatus)
        : undefined;
    const source =
      rawSource && (BILL_SOURCES as readonly string[]).includes(rawSource)
        ? (rawSource as BillSource)
        : undefined;

    const result = await listBillsInWorkspace(auth.session.workspaceSlug, {
      status,
      source,
      search: url.searchParams.get("search") ?? undefined,
      vendorQuery: url.searchParams.get("vendor") ?? undefined,
      financialYear: url.searchParams.get("fy") ?? undefined,
      expenseCategory: url.searchParams.get("category") ?? undefined,
      needsReviewOnly: url.searchParams.get("needsReviewOnly") === "true",
      overdueOnly: url.searchParams.get("overdueOnly") === "true",
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const rateLimited = enforceApiRateLimit(request, "api_bills_write", 60, 60 * 1000);
  if (rateLimited) return rateLimited;

  const auth = await requireAuthenticatedSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const parsed = createBillInputSchema.parse(body);
    const created = await createBillRecord(
      auth.session.workspaceSlug,
      sessionUserToActor(auth.session),
      {
        ...parsed,
        source: "manual",
      },
    );
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
