import { NextResponse } from "next/server";
import {
  enforceApiRateLimit,
  handleApiError,
  requireAuthenticatedSession,
} from "@/lib/api-helpers";
import { sessionUserToActor } from "@/lib/auth";
import {
  deleteBillInWorkspace,
  getBillDetailInWorkspace,
  updateBillInWorkspace,
} from "@/lib/bill-service";
import { humanUpdateBillInputSchema } from "@/lib/validation";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const rateLimited = enforceApiRateLimit(request, "api_bill_detail", 120, 60 * 1000);
  if (rateLimited) return rateLimited;

  const auth = await requireAuthenticatedSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const detail = await getBillDetailInWorkspace(auth.session.workspaceSlug, id);
    return NextResponse.json(detail);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const rateLimited = enforceApiRateLimit(request, "api_bill_write", 60, 60 * 1000);
  if (rateLimited) return rateLimited;

  const auth = await requireAuthenticatedSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = humanUpdateBillInputSchema.parse(body);
    const updated = await updateBillInWorkspace(
      auth.session.workspaceSlug,
      id,
      sessionUserToActor(auth.session),
      parsed,
    );
    return NextResponse.json(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const rateLimited = enforceApiRateLimit(request, "api_bill_delete", 30, 60 * 1000);
  if (rateLimited) return rateLimited;

  const auth = await requireAuthenticatedSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const result = await deleteBillInWorkspace(
      auth.session.workspaceSlug,
      id,
      sessionUserToActor(auth.session),
    );
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
