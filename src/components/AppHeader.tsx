"use client";

import { Building2, LogOut, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface AppHeaderProps {
  userName: string;
  userRole: "finance_admin" | "reviewer";
  workspaceName: string;
  workspaceGstin: string | null;
  financialYearLabel: string;
}

export function AppHeader({
  userName,
  userRole,
  workspaceName,
  workspaceGstin,
  financialYearLabel,
}: AppHeaderProps) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-slate-900 hover:opacity-90"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white shadow-sm">
              CL
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold tracking-tight">
                  ClearLedger
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                  India AP
                </span>
              </div>
              <p className="text-xs text-slate-500">
                GST-Aware Vendor Bill &amp; Approval Hub
              </p>
            </div>
          </Link>

          <div className="hidden h-7 w-px bg-slate-200 lg:block" />

          <div className="hidden items-center gap-2 text-xs text-slate-600 lg:flex">
            <Building2 className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-medium text-slate-800">{workspaceName}</span>
            {workspaceGstin ? (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                GSTIN: {workspaceGstin}
              </span>
            ) : null}
            <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-medium text-indigo-700">
              {financialYearLabel} (Apr–Mar) · IST
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200 sm:inline-flex">
            Synthetic Demo Workspace
          </span>

          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
            <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
            <span className="max-w-[140px] truncate font-medium text-slate-800">
              {userName}
            </span>
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                userRole === "finance_admin"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-sky-100 text-sky-800"
              }`}
            >
              {userRole === "finance_admin" ? "Finance Admin" : "AP Reviewer"}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{signingOut ? "Signing out..." : "Sign out"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
