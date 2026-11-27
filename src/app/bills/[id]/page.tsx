import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { BillDetailClient } from "@/components/BillDetailClient";
import { getCurrentSession } from "@/lib/auth";
import { ensureDemoWorkspace, getBillDetailInWorkspace } from "@/lib/bill-service";
import { getIndianFinancialYear } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function BillDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const { id } = await params;
  const fy = getIndianFinancialYear();

  let workspace: Awaited<ReturnType<typeof ensureDemoWorkspace>> | null = null;
  let detail: Awaited<ReturnType<typeof getBillDetailInWorkspace>> | null = null;
  let errorMessage: string | null = null;

  try {
    const [ws, billDetail] = await Promise.all([
      ensureDemoWorkspace(session.workspaceSlug),
      getBillDetailInWorkspace(session.workspaceSlug, id),
    ]);
    workspace = ws;
    detail = billDetail;
  } catch (err) {
    errorMessage =
      err instanceof Error
        ? err.message
        : "Unable to load this vendor bill from PostgreSQL.";
  }

  if (!detail || !workspace) {
    return (
      <div className="min-h-screen bg-slate-50">
        <AppHeader
          userName={session.name}
          userRole={session.role}
          workspaceName="Kaveri Digital Studio Pvt Ltd"
          workspaceGstin="29AABCK1234F1Z5"
          financialYearLabel={fy.label}
        />
        <main className="mx-auto max-w-3xl px-4 py-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-2xs">
            <h1 className="text-lg font-semibold text-slate-900">
              Vendor Bill Not Found
            </h1>
            <p className="mt-2 text-xs text-slate-600">{errorMessage}</p>
            <Link
              href="/"
              className="mt-5 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Return to Dashboard
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader
        userName={session.name}
        userRole={session.role}
        workspaceName={workspace.name}
        workspaceGstin={workspace.gstin}
        financialYearLabel={fy.label}
      />
      <BillDetailClient
        initialBill={detail.bill}
        initialLineItems={detail.lineItems}
        initialAuditLogs={detail.auditLogs}
        userRole={session.role}
      />
    </div>
  );
}
