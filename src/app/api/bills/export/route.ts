import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { bills } from "@/db/schema";
import {
  enforceApiRateLimit,
  handleApiError,
  requireAuthenticatedSession,
} from "@/lib/api-helpers";
import { ensureDemoWorkspace } from "@/lib/bill-service";
import { generateBillsCsv } from "@/lib/csv";
import { getTodayIST } from "@/lib/money";

export async function GET(request: Request) {
  const rateLimited = enforceApiRateLimit(request, "api_bills_export", 30, 60 * 1000);
  if (rateLimited) return rateLimited;

  const auth = await requireAuthenticatedSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const db = getDb();
    const workspace = await ensureDemoWorkspace(auth.session.workspaceSlug);
    const rows = await db
      .select()
      .from(bills)
      .where(eq(bills.workspaceId, workspace.id))
      .orderBy(desc(bills.createdAt));

    const csv = generateBillsCsv(rows);
    const todayIST = getTodayIST();
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="clearledger-ap-${todayIST}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
