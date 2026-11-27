import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { DashboardClient } from "@/components/DashboardClient";
import { getCurrentSession } from "@/lib/auth";
import { listBillsInWorkspace, type ApSummaryResult } from "@/lib/bill-service";
import { getIndianFinancialYear } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const fy = getIndianFinancialYear();
  let initialBills: Awaited<ReturnType<typeof listBillsInWorkspace>>["bills"] = [];
  let initialSummary: ApSummaryResult = {
    workspace: {
      id: "pending-db",
      slug: session.workspaceSlug,
      name: "Kaveri Digital Studio Pvt Ltd",
      gstin: "29AABCK1234F1Z5",
      stateName: "Karnataka",
      defaultCurrency: "INR",
    },
    totalBillsCount: 0,
    byCurrency: [],
  };
  let dbWarning: string | null = null;

  try {
    const data = await listBillsInWorkspace(session.workspaceSlug);
    initialBills = data.bills;
    initialSummary = data.summary;
  } catch (err) {
    dbWarning =
      err instanceof Error && err.message.includes("DATABASE_URL")
        ? "DATABASE_URL is not configured yet. Connect a free PostgreSQL database in .env.local to load and persist vendor bills."
        : "Unable to query PostgreSQL right now. Verify DATABASE_URL and run schema push before recording bills.";
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader
        userName={session.name}
        userRole={session.role}
        workspaceName={initialSummary.workspace.name}
        workspaceGstin={initialSummary.workspace.gstin}
        financialYearLabel={fy.label}
      />
      <DashboardClient
        initialBills={initialBills}
        initialSummary={initialSummary}
        currentFyLabel={fy.label}
        dbWarning={dbWarning}
      />
    </div>
  );
}
