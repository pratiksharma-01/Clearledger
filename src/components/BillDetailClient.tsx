"use client";

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  History,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BillSourceBadge, BillStatusBadge } from "@/components/StatusBadge";
import type { BillStatus, PaymentMethod, TransactionContext } from "@/db/schema";
import type {
  SerializedAuditLog,
  SerializedBill,
  SerializedLineItem,
} from "@/lib/bill-service";
import { formatCurrency, minorToDecimalString, parseMajorToMinor } from "@/lib/money";

interface BillDetailClientProps {
  initialBill: SerializedBill;
  initialLineItems: SerializedLineItem[];
  initialAuditLogs: SerializedAuditLog[];
  userRole: "finance_admin" | "reviewer";
}

interface EditableLineItem {
  description: string;
  hsnSac: string;
  quantity: string;
  taxableAmount: string;
  cgst: string;
  sgst: string;
  igst: string;
  cess: string;
  totalAmount: string;
}

const CONTEXT_OPTIONS: Array<{ value: TransactionContext; label: string }> = [
  { value: "domestic_b2b", label: "Domestic B2B" },
  { value: "rcm_applicable", label: "Reverse Charge (RCM)" },
  { value: "import_of_services", label: "Import of Services" },
  { value: "composition_vendor", label: "Composition Vendor" },
  { value: "unregistered_vendor", label: "Unregistered Vendor" },
  { value: "exempt_or_nil", label: "Exempt / Nil Rated" },
  { value: "unknown", label: "Unspecified / Review" },
];

export function BillDetailClient({
  initialBill,
  initialLineItems,
  initialAuditLogs,
  userRole,
}: BillDetailClientProps) {
  const router = useRouter();
  const [bill, setBill] = useState<SerializedBill>(initialBill);
  const [auditLogs, setAuditLogs] = useState<SerializedAuditLog[]>(initialAuditLogs);

  const [vendorLegalName, setVendorLegalName] = useState(initialBill.vendorLegalName);
  const [vendorGstin, setVendorGstin] = useState(initialBill.vendorGstin ?? "");
  const [vendorAddress, setVendorAddress] = useState(initialBill.vendorAddress ?? "");
  const [vendorState, setVendorState] = useState(initialBill.vendorState ?? "");
  const [recipientGstin, setRecipientGstin] = useState(
    initialBill.recipientGstin ?? "",
  );
  const [placeOfSupply, setPlaceOfSupply] = useState(initialBill.placeOfSupply ?? "");
  const [transactionContext, setTransactionContext] = useState<TransactionContext>(
    initialBill.transactionContext,
  );
  const [invoiceNumber, setInvoiceNumber] = useState(initialBill.invoiceNumber);
  const [invoiceDate, setInvoiceDate] = useState(initialBill.invoiceDate);
  const [dueDate, setDueDate] = useState(initialBill.dueDate ?? "");
  const [currency, setCurrency] = useState(initialBill.currency);
  const [expenseCategory, setExpenseCategory] = useState(initialBill.expenseCategory);
  const [reviewerNotes, setReviewerNotes] = useState(initialBill.reviewerNotes ?? "");

  const [taxableAmount, setTaxableAmount] = useState(
    minorToDecimalString(BigInt(initialBill.taxableAmountPaise), initialBill.currency),
  );
  const [cgst, setCgst] = useState(
    minorToDecimalString(BigInt(initialBill.cgstPaise), initialBill.currency),
  );
  const [sgst, setSgst] = useState(
    minorToDecimalString(BigInt(initialBill.sgstPaise), initialBill.currency),
  );
  const [igst, setIgst] = useState(
    minorToDecimalString(BigInt(initialBill.igstPaise), initialBill.currency),
  );
  const [cess, setCess] = useState(
    minorToDecimalString(BigInt(initialBill.cessPaise), initialBill.currency),
  );
  const [totalAmount, setTotalAmount] = useState(
    minorToDecimalString(BigInt(initialBill.totalAmountPaise), initialBill.currency),
  );

  const [lineItems, setLineItems] = useState<EditableLineItem[]>(
    initialLineItems.map((li) => ({
      description: li.description,
      hsnSac: li.hsnSac ?? "",
      quantity: li.quantity,
      taxableAmount: minorToDecimalString(
        BigInt(li.taxableAmountPaise),
        initialBill.currency,
      ),
      cgst: minorToDecimalString(BigInt(li.cgstPaise), initialBill.currency),
      sgst: minorToDecimalString(BigInt(li.sgstPaise), initialBill.currency),
      igst: minorToDecimalString(BigInt(li.igstPaise), initialBill.currency),
      cess: minorToDecimalString(BigInt(li.cessPaise), initialBill.currency),
      totalAmount: minorToDecimalString(
        BigInt(li.totalAmountPaise),
        initialBill.currency,
      ),
    })),
  );

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    initialBill.paymentMethod ?? "NEFT",
  );
  const [paymentReference, setPaymentReference] = useState(
    initialBill.paymentReference ?? "",
  );
  const [showPayPanel, setShowPayPanel] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isPaid = bill.status === "paid";

  function safePaise(raw: string): bigint {
    try {
      if (!raw.trim()) return 0n;
      return parseMajorToMinor(raw, currency);
    } catch {
      return 0n;
    }
  }

  const previewComputedTotal =
    safePaise(taxableAmount) +
    safePaise(cgst) +
    safePaise(sgst) +
    safePaise(igst) +
    safePaise(cess);

  function syncFromResponse(data: {
    bill: SerializedBill;
    lineItems: SerializedLineItem[];
    auditLogs: SerializedAuditLog[];
  }) {
    setBill(data.bill);
    setAuditLogs(data.auditLogs);
    setVendorLegalName(data.bill.vendorLegalName);
    setVendorGstin(data.bill.vendorGstin ?? "");
    setVendorAddress(data.bill.vendorAddress ?? "");
    setVendorState(data.bill.vendorState ?? "");
    setRecipientGstin(data.bill.recipientGstin ?? "");
    setPlaceOfSupply(data.bill.placeOfSupply ?? "");
    setTransactionContext(data.bill.transactionContext);
    setInvoiceNumber(data.bill.invoiceNumber);
    setInvoiceDate(data.bill.invoiceDate);
    setDueDate(data.bill.dueDate ?? "");
    setCurrency(data.bill.currency);
    setExpenseCategory(data.bill.expenseCategory);
    setReviewerNotes(data.bill.reviewerNotes ?? "");
    setTaxableAmount(
      minorToDecimalString(BigInt(data.bill.taxableAmountPaise), data.bill.currency),
    );
    setCgst(minorToDecimalString(BigInt(data.bill.cgstPaise), data.bill.currency));
    setSgst(minorToDecimalString(BigInt(data.bill.sgstPaise), data.bill.currency));
    setIgst(minorToDecimalString(BigInt(data.bill.igstPaise), data.bill.currency));
    setCess(minorToDecimalString(BigInt(data.bill.cessPaise), data.bill.currency));
    setTotalAmount(
      minorToDecimalString(BigInt(data.bill.totalAmountPaise), data.bill.currency),
    );
    setPaymentMethod(data.bill.paymentMethod ?? "NEFT");
    setPaymentReference(data.bill.paymentReference ?? "");
    setLineItems(
      data.lineItems.map((li) => ({
        description: li.description,
        hsnSac: li.hsnSac ?? "",
        quantity: li.quantity,
        taxableAmount: minorToDecimalString(
          BigInt(li.taxableAmountPaise),
          data.bill.currency,
        ),
        cgst: minorToDecimalString(BigInt(li.cgstPaise), data.bill.currency),
        sgst: minorToDecimalString(BigInt(li.sgstPaise), data.bill.currency),
        igst: minorToDecimalString(BigInt(li.igstPaise), data.bill.currency),
        cess: minorToDecimalString(BigInt(li.cessPaise), data.bill.currency),
        totalAmount: minorToDecimalString(
          BigInt(li.totalAmountPaise),
          data.bill.currency,
        ),
      })),
    );
  }

  async function submitPatch(payload: Record<string, unknown>, message: string) {
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/bills/${bill.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        error?: string;
        bill?: SerializedBill;
        lineItems?: SerializedLineItem[];
        auditLogs?: SerializedAuditLog[];
      };
      if (!res.ok || !data.bill || !data.lineItems || !data.auditLogs) {
        setError(data.error ?? "Failed to update vendor bill.");
        return;
      }
      syncFromResponse({
        bill: data.bill,
        lineItems: data.lineItems,
        auditLogs: data.auditLogs,
      });
      setSuccessMsg(`${message} (Saved at ${data.bill.updatedAtIST})`);
      router.refresh();
    } catch {
      setError("Network error while saving changes.");
    } finally {
      setSaving(false);
    }
  }

  function handleSaveEdits(e: React.FormEvent) {
    e.preventDefault();
    if (isPaid) {
      const payload: Record<string, unknown> = {
        reviewerNotes: reviewerNotes || null,
      };
      if (userRole === "finance_admin") {
        payload.paymentMethod = paymentMethod;
        payload.paymentReference = paymentReference || null;
      }
      void submitPatch(payload, `Updated notes on ${bill.billCode}`);
      return;
    }

    const payload: Record<string, unknown> = {
      vendorLegalName,
      vendorGstin: vendorGstin || null,
      vendorAddress: vendorAddress || null,
      vendorState: vendorState || null,
      recipientGstin: recipientGstin || null,
      placeOfSupply: placeOfSupply || null,
      transactionContext,
      invoiceNumber,
      invoiceDate,
      dueDate: dueDate || null,
      currency,
      taxableAmount,
      cgst,
      sgst,
      igst,
      cess,
      totalAmount,
      expenseCategory,
      reviewerNotes: reviewerNotes || null,
      lineItems: lineItems.map((li) => ({
        description: li.description,
        hsnSac: li.hsnSac || null,
        quantity: li.quantity || "1",
        taxableAmount: li.taxableAmount || "0",
        cgst: li.cgst || "0",
        sgst: li.sgst || "0",
        igst: li.igst || "0",
        cess: li.cess || "0",
        totalAmount: li.totalAmount || "0",
      })),
    };

    void submitPatch(payload, `Saved changes to ${bill.billCode}`);
  }

  function handleStatusTransition(nextStatus: BillStatus) {
    if (nextStatus === "approved" && bill.requiresHumanReview) {
      const ok = window.confirm(
        `This bill currently has ${bill.reviewFlags.length} GST/arithmetic review flag(s). Confirm you have reviewed them and want to approve ${bill.billCode}?`,
      );
      if (!ok) return;
    }
    if (nextStatus === "rejected") {
      const ok = window.confirm(`Reject ${bill.billCode} (${bill.vendorLegalName})?`);
      if (!ok) return;
    }
    void submitPatch({ status: nextStatus }, `Marked ${bill.billCode} as ${nextStatus}`);
  }

  function handleMarkPaid(e: React.FormEvent) {
    e.preventDefault();
    if (!paymentReference.trim()) {
      setError("UTR / payment reference is required to mark a bill as Paid.");
      return;
    }
    setShowPayPanel(false);
    void submitPatch(
      {
        status: "paid",
        paymentMethod,
        paymentReference: paymentReference.trim(),
      },
      `Marked ${bill.billCode} as PAID (${paymentMethod} · ${paymentReference.trim()})`,
    );
  }

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/bills/${bill.id}`, { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to delete bill.");
        setShowDeleteModal(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while deleting bill.");
    } finally {
      setDeleting(false);
    }
  }

  function recalculateHeaderFromLines() {
    let t = 0n;
    let c = 0n;
    let s = 0n;
    let ig = 0n;
    let ce = 0n;
    for (const row of lineItems) {
      t += safePaise(row.taxableAmount);
      c += safePaise(row.cgst);
      s += safePaise(row.sgst);
      ig += safePaise(row.igst);
      ce += safePaise(row.cess);
    }
    const tot = t + c + s + ig + ce;
    setTaxableAmount(minorToDecimalString(t, currency));
    setCgst(minorToDecimalString(c, currency));
    setSgst(minorToDecimalString(s, currency));
    setIgst(minorToDecimalString(ig, currency));
    setCess(minorToDecimalString(ce, currency));
    setTotalAmount(minorToDecimalString(tot, currency));
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            AP Queue
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-xl font-bold text-slate-900">
                {bill.billCode}
              </h1>
              <BillStatusBadge status={bill.status} />
              <BillSourceBadge source={bill.source} />
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                {bill.currency}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {bill.vendorLegalName} · Invoice #{bill.invoiceNumber} · Created{" "}
              {bill.createdAtIST}
            </p>
          </div>
        </div>

        {/* Role-gated Workflow Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {(bill.status === "draft" ||
            bill.status === "pending_review" ||
            bill.status === "rejected") && (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleStatusTransition("approved")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Approve Bill
              </button>
              {bill.status !== "rejected" ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleStatusTransition("rejected")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </button>
              ) : null}
            </>
          )}

          {bill.status === "approved" && userRole === "finance_admin" ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => setShowPayPanel((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <CreditCard className="h-3.5 w-3.5" />
              Mark as Paid (UTR)
            </button>
          ) : null}

          {bill.status === "approved" && userRole !== "finance_admin" ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-xs text-slate-600">
              <Lock className="h-3.5 w-3.5" />
              Payout &amp; UTR requires Finance Admin
            </span>
          ) : null}

          {userRole === "finance_admin" ? (
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-rose-300 hover:text-rose-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          ) : null}
        </div>
      </div>

      {/* Feedback Banners */}
      {successMsg ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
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

      {/* Deterministic GST Arithmetic & Review Status */}
      {bill.requiresHumanReview ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <span>
              Flagged for Human Review ({bill.reviewFlags.length} deterministic
              check(s))
            </span>
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-amber-800">
            {bill.reviewFlags.map((flag, i) => (
              <li key={i}>{flag}</li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-amber-700">
            Non-advisory operational check only — verify GSTIN, Place of Supply, and
            invoice figures manually before approval.
          </p>
        </div>
      ) : (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-800">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Deterministic arithmetic &amp; GST structure check passed (non-advisory).
          </span>
          <span className="font-semibold tabular-nums">
            Total: {bill.totalAmountFormatted}
          </span>
        </div>
      )}

      {/* Finance Admin Mark-as-Paid Drawer */}
      {showPayPanel && userRole === "finance_admin" && bill.status === "approved" ? (
        <form
          onSubmit={handleMarkPaid}
          className="rounded-xl border border-emerald-300 bg-emerald-50/50 p-4"
        >
          <h2 className="text-sm font-semibold text-slate-900">
            Record Payout &amp; Mark Bill as Paid
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Records manual bank transfer metadata in ClearLedger (no bank execution).
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="NEFT">NEFT</option>
                <option value="RTGS">RTGS</option>
                <option value="IMPS">IMPS</option>
                <option value="UPI">UPI</option>
                <option value="OTHER">OTHER</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                UTR / Bank Payment Reference *
              </label>
              <input
                required
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="e.g. HDFCN26331904812"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPayPanel(false)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Confirm Paid
            </button>
          </div>
        </form>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Editable Form */}
        <form
          onSubmit={handleSaveEdits}
          className="space-y-6 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-8"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Vendor, GST &amp; Invoice Details
              </h2>
              <p className="text-[11px] text-slate-500">
                {isPaid
                  ? "Bill is marked Paid — accounting amounts are locked. Notes/payment ref remain editable by Finance Admin."
                  : "Edit extracted fields below and click Save Changes to persist."}
              </p>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Vendor Legal Name
              </label>
              <input
                required
                disabled={isPaid}
                value={vendorLegalName}
                onChange={(e) => setVendorLegalName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Vendor GSTIN
              </label>
              <input
                disabled={isPaid}
                maxLength={15}
                value={vendorGstin}
                onChange={(e) => setVendorGstin(e.target.value.toUpperCase())}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Vendor State
              </label>
              <input
                disabled={isPaid}
                value={vendorState}
                onChange={(e) => setVendorState(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Recipient GSTIN
              </label>
              <input
                disabled={isPaid}
                maxLength={15}
                value={recipientGstin}
                onChange={(e) => setRecipientGstin(e.target.value.toUpperCase())}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Place of Supply
              </label>
              <input
                disabled={isPaid}
                value={placeOfSupply}
                onChange={(e) => setPlaceOfSupply(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Transaction Context
              </label>
              <select
                disabled={isPaid}
                value={transactionContext}
                onChange={(e) =>
                  setTransactionContext(e.target.value as TransactionContext)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
              >
                {CONTEXT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Supplier Invoice Number
              </label>
              <input
                required
                disabled={isPaid}
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Expense Category
              </label>
              <input
                required
                disabled={isPaid}
                value={expenseCategory}
                onChange={(e) => setExpenseCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Invoice Date ({bill.invoiceDateIN})
              </label>
              <input
                type="date"
                required
                disabled={isPaid}
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Due Date ({bill.dueDateIN})
              </label>
              <input
                type="date"
                disabled={isPaid}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Vendor Address
              </label>
              <input
                disabled={isPaid}
                value={vendorAddress}
                onChange={(e) => setVendorAddress(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>
          </div>

          {/* Monetary & GST Header Totals */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                Taxable Value &amp; GST Split ({currency})
              </h3>
              {!isPaid && lineItems.length > 0 ? (
                <button
                  type="button"
                  onClick={recalculateHeaderFromLines}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  Sync Header Totals from Line Items
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Taxable Value
                </label>
                <input
                  disabled={isPaid}
                  value={taxableAmount}
                  onChange={(e) => setTaxableAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  CGST
                </label>
                <input
                  disabled={isPaid}
                  value={cgst}
                  onChange={(e) => setCgst(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  SGST
                </label>
                <input
                  disabled={isPaid}
                  value={sgst}
                  onChange={(e) => setSgst(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  IGST
                </label>
                <input
                  disabled={isPaid}
                  value={igst}
                  onChange={(e) => setIgst(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Cess
                </label>
                <input
                  disabled={isPaid}
                  value={cess}
                  onChange={(e) => setCess(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Stated Invoice Total
                </label>
                <input
                  disabled={isPaid}
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-semibold tabular-nums disabled:bg-slate-100"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between border-t border-slate-200 pt-2.5 text-xs">
              <span className="text-slate-600">Deterministic Computed Sum:</span>
              <span className="font-bold text-slate-900 tabular-nums">
                {formatCurrency(previewComputedTotal, currency)}
              </span>
            </div>
          </div>

          {/* Line Items */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                Line Items ({lineItems.length})
              </h3>
              {!isPaid ? (
                <button
                  type="button"
                  onClick={() =>
                    setLineItems((prev) => [
                      ...prev,
                      {
                        description: "",
                        hsnSac: "",
                        quantity: "1",
                        taxableAmount: "0.00",
                        cgst: "0.00",
                        sgst: "0.00",
                        igst: "0.00",
                        cess: "0.00",
                        totalAmount: "0.00",
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3 w-3" /> Add Item
                </button>
              ) : null}
            </div>

            {lineItems.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
                No itemized rows attached to this invoice.
              </p>
            ) : (
              <div className="space-y-2.5">
                {lineItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-[10px] font-medium text-slate-500">
                        Description
                      </label>
                      <input
                        disabled={isPaid}
                        value={item.description}
                        onChange={(e) =>
                          setLineItems((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, description: e.target.value } : r,
                            ),
                          )
                        }
                        className="w-full rounded border border-slate-300 px-2 py-1 text-xs disabled:bg-slate-100"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[10px] font-medium text-slate-500">
                        HSN / SAC
                      </label>
                      <input
                        disabled={isPaid}
                        value={item.hsnSac}
                        onChange={(e) =>
                          setLineItems((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, hsnSac: e.target.value } : r,
                            ),
                          )
                        }
                        className="w-full rounded border border-slate-300 px-2 py-1 font-mono text-xs disabled:bg-slate-100"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[10px] font-medium text-slate-500">
                        Taxable
                      </label>
                      <input
                        disabled={isPaid}
                        value={item.taxableAmount}
                        onChange={(e) =>
                          setLineItems((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, taxableAmount: e.target.value } : r,
                            ),
                          )
                        }
                        className="w-full rounded border border-slate-300 px-2 py-1 text-xs tabular-nums disabled:bg-slate-100"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[10px] font-medium text-slate-500">
                        Line Total
                      </label>
                      <input
                        disabled={isPaid}
                        value={item.totalAmount}
                        onChange={(e) =>
                          setLineItems((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, totalAmount: e.target.value } : r,
                            ),
                          )
                        }
                        className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-medium tabular-nums disabled:bg-slate-100"
                      />
                    </div>
                    <div className="flex items-end justify-end sm:col-span-1">
                      {!isPaid ? (
                        <button
                          type="button"
                          onClick={() =>
                            setLineItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove line item"
                          className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Payment Reference Snapshot (when Paid or Finance Admin) */}
          {bill.status === "paid" || bill.paymentReference ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                Payment Reference (UTR)
              </h3>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Method
                  </label>
                  <select
                    disabled={userRole !== "finance_admin"}
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100"
                  >
                    <option value="NEFT">NEFT</option>
                    <option value="RTGS">RTGS</option>
                    <option value="IMPS">IMPS</option>
                    <option value="UPI">UPI</option>
                    <option value="OTHER">OTHER</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    UTR / Reference
                  </label>
                  <input
                    disabled={userRole !== "finance_admin"}
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs disabled:bg-slate-100"
                  />
                </div>
              </div>
              {bill.paidAt ? (
                <p className="mt-2 text-[11px] text-emerald-700">
                  Recorded Paid: {bill.paidAtIST}
                </p>
              ) : null}
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Reviewer Notes
            </label>
            <textarea
              rows={3}
              value={reviewerNotes}
              onChange={(e) => setReviewerNotes(e.target.value)}
              placeholder="Add verification notes, cost center details, or approval remarks..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>

        {/* Immutable Audit Trail */}
        <aside className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-4">
          <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
            <History className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Immutable Audit Log
            </h2>
          </div>

          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-500">No audit entries recorded yet.</p>
          ) : (
            <ol className="space-y-4">
              {auditLogs.map((log) => (
                <li
                  key={log.id}
                  className="relative border-l-2 border-slate-200 pl-4 text-xs"
                >
                  <span
                    className={`absolute top-1 -left-[5px] h-2 w-2 rounded-full ${
                      log.action === "unauthorized_attempt"
                        ? "bg-rose-500"
                        : log.actorType === "claude_mcp"
                          ? "bg-violet-500"
                          : "bg-indigo-500"
                    }`}
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                        log.actorType === "claude_mcp"
                          ? "bg-violet-100 text-violet-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {log.actorRole}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {log.action}
                    </span>
                  </div>
                  <p className="mt-1 leading-relaxed text-slate-800">{log.summary}</p>
                  <p className="mt-1 text-[10px] text-slate-400">{log.createdAtIST}</p>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>

      {/* Delete Confirmation Modal (Finance Admin Only) */}
      {showDeleteModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              Delete {bill.billCode}?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              This will permanently remove <strong>{bill.billCode}</strong> (
              {bill.vendorLegalName}, {bill.totalAmountFormatted}) and its audit
              history from PostgreSQL.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
