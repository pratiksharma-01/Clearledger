"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Download,
  FileText,
  IndianRupee,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { BillSourceBadge, BillStatusBadge } from "@/components/StatusBadge";
import { NewBillModal } from "@/components/NewBillModal";
import type { BillSource, BillStatus } from "@/db/schema";
import type { ApSummaryResult, SerializedBill } from "@/lib/bill-service";

interface DashboardClientProps {
  initialBills: SerializedBill[];
  initialSummary: ApSummaryResult;
  currentFyLabel: string;
  dbWarning?: string | null;
}

type StatusTab = "all" | BillStatus | "needs_review" | "overdue";

export function DashboardClient({
  initialBills,
  initialSummary,
  currentFyLabel,
  dbWarning = null,
}: DashboardClientProps) {
  const router = useRouter();
  const [bills, setBills] = useState<SerializedBill[]>(initialBills);
  const [summary, setSummary] = useState<ApSummaryResult>(initialSummary);
  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | BillSource>("all");
  const [fyFilter, setFyFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(dbWarning);
  const [banner, setBanner] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);

  const fetchFiltered = useCallback(
    async (opts?: {
      nextTab?: StatusTab;
      nextSource?: "all" | BillSource;
      nextFy?: string;
      nextSearch?: string;
    }) => {
      const tab = opts?.nextTab ?? statusTab;
      const src = opts?.nextSource ?? sourceFilter;
      const fy = opts?.nextFy ?? fyFilter;
      const q = opts?.nextSearch ?? search;

      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (tab === "needs_review") params.set("needsReviewOnly", "true");
        else if (tab === "overdue") params.set("overdueOnly", "true");
        else if (tab !== "all") params.set("status", tab);

        if (src !== "all") params.set("source", src);
        if (fy !== "all") params.set("fy", fy);
        if (q.trim()) params.set("search", q.trim());

        const res = await fetch(`/api/bills?${params.toString()}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as {
          error?: string;
          bills?: SerializedBill[];
          summary?: ApSummaryResult;
        };

        if (!res.ok) {
          setError(data.error ?? "Failed to refresh bills.");
          return;
        }
        if (data.bills) setBills(data.bills);
        if (data.summary) setSummary(data.summary);
      } catch {
        setError("Network error while fetching bills.");
      } finally {
        setLoading(false);
      }
    },
    [fyFilter, search, sourceFilter, statusTab],
  );

  const inrBucket =
    summary.byCurrency.find((b) => b.currency === "INR") ?? summary.byCurrency[0];
  const otherBuckets = summary.byCurrency.filter(
    (b) => b.currency !== (inrBucket?.currency ?? "INR"),
  );

  function handleTabChange(next: StatusTab) {
    setStatusTab(next);
    void fetchFiltered({ nextTab: next });
  }

  function handleVendorQuickFilter(vendorName: string) {
    setSearch(vendorName);
    void fetchFiltered({ nextSearch: vendorName });
  }

  async function handleExportCsv() {
    setError(null);
    try {
      const res = await fetch("/api/bills/export", { cache: "no-store" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Failed to export CSV.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "clearledger-ap.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("Network error while exporting CSV.");
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Synthetic & Non-Advisory GST Notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-2xs">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            <span className="font-semibold text-slate-800">
              GST-Aware AP Workflow (Non-Advisory):
            </span>{" "}
            Arithmetic reconciliation and review flags assist human verification.
            ClearLedger does not file GST returns, generate e-invoices, or execute
            bank payouts. All records use synthetic Indian demo data.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CA CSV
          </button>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            New Bill
          </button>
        </div>
      </div>

      {banner ? (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {banner}
          </span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-emerald-700 underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
        >
          {error}
        </div>
      ) : null}

      {/* Priority KPI Cards */}
      <section aria-label="Accounts Payable Summary">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Payables Snapshot ({inrBucket?.currency ?? "INR"} Primary · {currentFyLabel})
          </h2>
          {otherBuckets.length > 0 ? (
            <div className="flex flex-wrap gap-2 text-[11px] text-slate-600">
              {otherBuckets.map((b) => (
                <span
                  key={b.currency}
                  className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-medium tabular-nums"
                >
                  Non-INR ({b.currency}): {b.totalOutstandingFormatted} outstanding
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Outstanding Payables</span>
              <IndianRupee className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {inrBucket?.totalOutstandingFormatted ?? "₹0.00"}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Draft + Pending Review + Approved
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleTabChange("pending_review")}
            className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-2xs transition hover:border-amber-300"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Pending Review</span>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                {inrBucket?.pendingReviewCount ?? 0} bills
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {inrBucket?.pendingReviewFormatted ?? "₹0.00"}
            </p>
            <p className="mt-1 text-[11px] text-amber-700">
              {inrBucket?.needsReviewCount ?? 0} flagged for human check
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("approved")}
            className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-2xs transition hover:border-indigo-300"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Approved (Ready for Payout)</span>
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                {inrBucket?.approvedCount ?? 0} bills
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {inrBucket?.approvedFormatted ?? "₹0.00"}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Awaiting Finance Admin UTR entry
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("overdue")}
            className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-2xs transition hover:border-rose-300"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Overdue Bills (IST)</span>
              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                {inrBucket?.overdueCount ?? 0} overdue
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight text-rose-700 tabular-nums">
              {inrBucket?.overdueFormatted ?? "₹0.00"}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Unpaid bills past due date
            </p>
          </button>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Due in Next 7 Days</span>
              <CalendarClock className="h-4 w-4 text-sky-600" />
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {inrBucket?.dueNext7DaysFormatted ?? "₹0.00"}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {inrBucket?.dueNext7DaysCount ?? 0} upcoming bill(s) in IST
            </p>
          </div>
        </div>
      </section>

      {/* Vendor-wise Outstanding & GST Breakdown */}
      <section className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Vendor-Wise Outstanding ({inrBucket?.currency ?? "INR"})
            </h3>
            <span className="text-[11px] text-slate-500">Click vendor to filter</span>
          </div>
          {!inrBucket || inrBucket.vendorOutstanding.length === 0 ? (
            <p className="py-4 text-xs text-slate-500">
              No outstanding vendor payables in {inrBucket?.currency ?? "INR"}.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {inrBucket.vendorOutstanding.map((vendor) => (
                <button
                  key={vendor.vendorLegalName}
                  type="button"
                  onClick={() => handleVendorQuickFilter(vendor.vendorLegalName)}
                  className="flex w-full items-center justify-between py-2.5 text-left hover:bg-slate-50"
                >
                  <div className="min-w-0 pr-3">
                    <p className="truncate text-xs font-medium text-slate-800">
                      {vendor.vendorLegalName}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {vendor.vendorGstin ? (
                        <span className="font-mono">{vendor.vendorGstin}</span>
                      ) : (
                        "No GSTIN"
                      )}{" "}
                      · {vendor.billCount} unpaid bill(s)
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-slate-900 tabular-nums">
                    {vendor.outstandingFormatted}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Operational GST Breakdown ({inrBucket?.currency ?? "INR"})
            </h3>
            <span className="text-[11px] text-slate-500">
              Excludes rejected bills · Verify before filing
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Taxable Value</p>
              <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                {inrBucket?.gstBreakdown.taxableFormatted ?? "₹0.00"}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">CGST</p>
              <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                {inrBucket?.gstBreakdown.cgstFormatted ?? "₹0.00"}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">SGST</p>
              <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                {inrBucket?.gstBreakdown.sgstFormatted ?? "₹0.00"}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">IGST</p>
              <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                {inrBucket?.gstBreakdown.igstFormatted ?? "₹0.00"}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Cess</p>
              <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                {inrBucket?.gstBreakdown.cessFormatted ?? "₹0.00"}
              </p>
            </div>
            <div className="rounded-lg bg-emerald-50 p-3">
              <p className="text-[11px] text-emerald-700">Paid Total</p>
              <p className="mt-1 text-sm font-semibold text-emerald-800 tabular-nums">
                {inrBucket?.paidFormatted ?? "₹0.00"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar + AP Bills Ledger */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: "All Bills" },
                  { id: "pending_review", label: "Pending Review" },
                  { id: "approved", label: "Approved" },
                  { id: "paid", label: "Paid" },
                  { id: "rejected", label: "Rejected" },
                  { id: "needs_review", label: "Needs Tax Review" },
                  { id: "overdue", label: "Overdue" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    statusTab === tab.id
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void fetchFiltered({ nextSearch: search });
                  }}
                  placeholder="Bill code, vendor, GSTIN, invoice #, UTR..."
                  className="w-56 rounded-lg border border-slate-300 py-1.5 pr-2.5 pl-8 text-xs focus:border-indigo-500 focus:outline-none sm:w-64"
                />
              </div>

              <select
                aria-label="Filter by source"
                value={sourceFilter}
                onChange={(e) => {
                  const next = e.target.value as "all" | BillSource;
                  setSourceFilter(next);
                  void fetchFiltered({ nextSource: next });
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="all">All Sources</option>
                <option value="claude_mcp">Claude MCP</option>
                <option value="manual">Manual</option>
                <option value="seed">Sample Seed</option>
              </select>

              <select
                aria-label="Filter by Financial Year"
                value={fyFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setFyFilter(next);
                  void fetchFiltered({ nextFy: next });
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="all">All Financial Years</option>
                <option value="FY 2026-27">FY 2026-27</option>
                <option value="FY 2025-26">FY 2025-26</option>
              </select>

              <button
                type="button"
                onClick={() => void fetchFiltered()}
                disabled={loading}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>
          </div>
        </div>

        {loading && bills.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Loading vendor bills...
          </div>
        ) : bills.length === 0 ? (
          <div className="p-10 text-center">
            <FileText className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No vendor bills match your current filters
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Send an invoice via Claude MCP or click &ldquo;New Bill&rdquo; to create
              a synthetic vendor bill.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Bill ID</th>
                    <th className="px-4 py-3">Vendor &amp; GSTIN</th>
                    <th className="px-4 py-3">Invoice # &amp; Date</th>
                    <th className="px-4 py-3">Due Date</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3 text-right">Total Amount</th>
                    <th className="px-4 py-3">Status &amp; Review</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bills.map((bill) => (
                    <tr key={bill.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-mono font-semibold text-indigo-700">
                        <Link href={`/bills/${bill.id}`} className="hover:underline">
                          {bill.billCode}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {bill.vendorLegalName}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {bill.vendorGstin ?? "No GSTIN"}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">
                          {bill.invoiceNumber}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {bill.invoiceDateIN}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-700">{bill.dueDateIN}</div>
                        {bill.isOverdue ? (
                          <span className="inline-block rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                            Overdue
                          </span>
                        ) : bill.isDueIn7Days ? (
                          <span className="inline-block rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">
                            Due &le;7d
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {bill.expenseCategory}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-semibold text-slate-900 tabular-nums">
                          {bill.totalAmountFormatted}
                        </div>
                        <div className="text-[10px] text-slate-500 tabular-nums">
                          Taxable {bill.taxableAmountFormatted}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1">
                          <BillStatusBadge status={bill.status} />
                          {bill.requiresHumanReview ? (
                            <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                              <AlertTriangle className="h-2.5 w-2.5" />
                              Review Flags ({bill.reviewFlags.length})
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <BillSourceBadge source={bill.source} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/bills/${bill.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Open <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="divide-y divide-slate-100 md:hidden">
              {bills.map((bill) => (
                <Link
                  key={bill.id}
                  href={`/bills/${bill.id}`}
                  className="block p-4 hover:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-semibold text-indigo-700">
                        {bill.billCode}
                      </span>
                      <p className="mt-0.5 text-sm font-medium text-slate-900">
                        {bill.vendorLegalName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {bill.invoiceNumber} · {bill.invoiceDateIN}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-slate-900 tabular-nums">
                        {bill.totalAmountFormatted}
                      </p>
                      <div className="mt-1 flex justify-end gap-1">
                        <BillStatusBadge status={bill.status} />
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                    <BillSourceBadge source={bill.source} />
                    <span>Due: {bill.dueDateIN}</span>
                    {bill.requiresHumanReview ? (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-800">
                        {bill.reviewFlags.length} Review Flag(s)
                      </span>
                    ) : null}
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-2 pb-4 text-[11px] text-slate-500">
        <span className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-violet-600" />
          Remote MCP endpoint ready at <code className="font-mono">/api/mcp</code>{" "}
          (Zero AI inside ClearLedger)
        </span>
        <span>Synthetic Indian MSME demo workspace · INR default · IST</span>
      </footer>

      <NewBillModal
        open={showNewModal}
        onClose={() => setShowNewModal(false)}
        defaultRecipientGstin={summary.workspace.gstin}
        onCreated={(billId, billCode) => {
          setShowNewModal(false);
          setBanner(`Created ${billCode} and saved to PostgreSQL.`);
          void fetchFiltered();
          router.push(`/bills/${billId}`);
        }}
      />
    </div>
  );
}
