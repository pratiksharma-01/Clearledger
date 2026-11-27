import { CheckCircle2, FileSpreadsheet, ShieldAlert } from "lucide-react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getCurrentSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getCurrentSession();
  if (session) {
    redirect("/");
  }

  const financeAdminEmailHint =
    process.env.DEMO_FINANCE_ADMIN_EMAIL?.trim() ||
    "finance.admin@kaveridigital.example";
  const reviewerEmailHint =
    process.env.DEMO_REVIEWER_EMAIL?.trim() ||
    "ap.reviewer@kaveridigital.example";

  return (
    <main className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto grid w-full max-w-5xl items-center gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-6">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-base font-bold text-white shadow-sm">
              CL
            </span>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                ClearLedger
              </h1>
              <p className="text-xs font-medium text-indigo-700">
                India-First Vendor Bill &amp; Accounts Payable Control Hub
              </p>
            </div>
          </div>

          <p className="text-base leading-relaxed text-slate-600">
            Customers use their own Claude account to parse messy Indian vendor
            invoices over MCP. ClearLedger handles deterministic INR &amp; GST
            reconciliation, role-gated human approvals, UTR tracking, and CA-ready
            exports with <strong>zero AI inside the application</strong>.
          </p>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div className="text-xs text-slate-600">
                <span className="font-semibold text-slate-800">
                  INR &amp; Indian Localization:
                </span>{" "}
                <code className="font-mono">₹1,00,000.00</code> Indian grouping,{" "}
                <code className="font-mono">DD/MM/YYYY</code> dates,{" "}
                <code className="font-mono">Asia/Kolkata</code> (IST), April–March FY.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div className="text-xs text-slate-600">
                <span className="font-semibold text-slate-800">
                  Role-Gated Workflow:
                </span>{" "}
                Claude MCP creates bills in <code className="font-mono">pending_review</code>{" "}
                only; only humans can approve, reject, or record UTR payments.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="text-xs text-slate-600">
                <span className="font-semibold text-slate-800">
                  Non-Advisory GST Review:
                </span>{" "}
                Deterministic arithmetic checks and mismatch flags for human review.
                Not a GST filing or tax advisory tool.
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <LoginForm
            financeAdminEmailHint={financeAdminEmailHint}
            reviewerEmailHint={reviewerEmailHint}
          />
        </div>
      </div>
    </main>
  );
}
