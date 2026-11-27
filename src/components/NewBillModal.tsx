"use client";

import { Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { TransactionContext } from "@/db/schema";
import { formatCurrency, parseMajorToMinor } from "@/lib/money";

interface NewBillModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (billId: string, billCode: string) => void;
  defaultRecipientGstin: string | null;
}

interface LineItemDraft {
  description: string;
  hsnSac: string;
  taxableAmount: string;
  cgst: string;
  sgst: string;
  igst: string;
  cess: string;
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

export function NewBillModal({
  open,
  onClose,
  onCreated,
  defaultRecipientGstin,
}: NewBillModalProps) {
  const [vendorLegalName, setVendorLegalName] = useState("");
  const [vendorGstin, setVendorGstin] = useState("");
  const [vendorState, setVendorState] = useState("Karnataka");
  const [recipientGstin, setRecipientGstin] = useState(defaultRecipientGstin ?? "");
  const [placeOfSupply, setPlaceOfSupply] = useState("29-Karnataka");
  const [transactionContext, setTransactionContext] =
    useState<TransactionContext>("domestic_b2b");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState("2026-11-27");
  const [dueDate, setDueDate] = useState("2026-12-12");
  const [currency, setCurrency] = useState("INR");
  const [expenseCategory, setExpenseCategory] = useState("Cloud & IT Infrastructure");
  const [reviewerNotes, setReviewerNotes] = useState("");
  const [lineItems, setLineItems] = useState<LineItemDraft[]>([
    {
      description: "",
      hsnSac: "998315",
      taxableAmount: "0.00",
      cgst: "0.00",
      sgst: "0.00",
      igst: "0.00",
      cess: "0.00",
    },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function safePaise(val: string): bigint {
    try {
      if (!val.trim()) return 0n;
      return parseMajorToMinor(val, currency);
    } catch {
      return 0n;
    }
  }

  let taxableSum = 0n;
  let cgstSum = 0n;
  let sgstSum = 0n;
  let igstSum = 0n;
  let cessSum = 0n;

  for (const item of lineItems) {
    taxableSum += safePaise(item.taxableAmount);
    cgstSum += safePaise(item.cgst);
    sgstSum += safePaise(item.sgst);
    igstSum += safePaise(item.igst);
    cessSum += safePaise(item.cess);
  }
  const grandTotal = taxableSum + cgstSum + sgstSum + igstSum + cessSum;

  function updateLineItem(idx: number, field: keyof LineItemDraft, value: string) {
    setLineItems((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)),
    );
  }

  function addLineItem() {
    setLineItems((prev) => [
      ...prev,
      {
        description: "",
        hsnSac: "",
        taxableAmount: "0.00",
        cgst: "0.00",
        sgst: "0.00",
        igst: "0.00",
        cess: "0.00",
      },
    ]);
  }

  function removeLineItem(idx: number) {
    setLineItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const preparedItems = lineItems.map((item) => {
        const t = parseMajorToMinor(item.taxableAmount || "0", currency);
        const c = parseMajorToMinor(item.cgst || "0", currency);
        const s = parseMajorToMinor(item.sgst || "0", currency);
        const ig = parseMajorToMinor(item.igst || "0", currency);
        const ce = parseMajorToMinor(item.cess || "0", currency);
        const lineTot = t + c + s + ig + ce;
        return {
          description: item.description.trim() || "Vendor Services",
          hsnSac: item.hsnSac.trim() || null,
          taxableAmount: item.taxableAmount || "0",
          cgst: item.cgst || "0",
          sgst: item.sgst || "0",
          igst: item.igst || "0",
          cess: item.cess || "0",
          totalAmount: (Number(lineTot) / 100).toFixed(currency === "JPY" ? 0 : 2),
        };
      });

      const scaleDiv = currency === "JPY" ? 1 : 100;
      const decimals = currency === "JPY" ? 0 : 2;
      const toStr = (v: bigint) => {
        const neg = v < 0n;
        const abs = neg ? -v : v;
        if (decimals === 0) return `${neg ? "-" : ""}${abs.toString()}`;
        const whole = abs / BigInt(scaleDiv);
        const frac = (abs % BigInt(scaleDiv)).toString().padStart(decimals, "0");
        return `${neg ? "-" : ""}${whole.toString()}.${frac}`;
      };

      const res = await fetch("/api/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorLegalName,
          vendorGstin: vendorGstin || null,
          vendorState: vendorState || null,
          recipientGstin: recipientGstin || null,
          placeOfSupply: placeOfSupply || null,
          transactionContext,
          invoiceNumber,
          invoiceDate,
          dueDate: dueDate || null,
          currency,
          taxableAmount: toStr(taxableSum),
          cgst: toStr(cgstSum),
          sgst: toStr(sgstSum),
          igst: toStr(igstSum),
          cess: toStr(cessSum),
          totalAmount: toStr(grandTotal),
          expenseCategory,
          reviewerNotes: reviewerNotes || null,
          lineItems: preparedItems,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        bill?: { id: string; billCode: string };
      };
      if (!res.ok || !data.bill) {
        setError(data.error ?? "Failed to create bill.");
        return;
      }

      onCreated(data.bill.id, data.bill.billCode);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Invalid monetary input or network error.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-bill-title"
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h2 id="new-bill-title" className="text-lg font-semibold text-slate-900">
              Record Vendor Bill (Manual Entry)
            </h2>
            <p className="text-xs text-slate-500">
              Enters AP queue as Pending Review with deterministic GST arithmetic checks.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Vendor Legal Name *
              </label>
              <input
                required
                value={vendorLegalName}
                onChange={(e) => setVendorLegalName(e.target.value)}
                placeholder="e.g. MeghCloud Infrastructure Services Pvt Ltd"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Vendor GSTIN (15-char, optional)
              </label>
              <input
                maxLength={15}
                value={vendorGstin}
                onChange={(e) => setVendorGstin(e.target.value.toUpperCase())}
                placeholder="29AABCM5678K1Z2"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Supplier Invoice Number *
              </label>
              <input
                required
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="MC/2026-27/0419"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Expense Category *
              </label>
              <input
                required
                value={expenseCategory}
                onChange={(e) => setExpenseCategory(e.target.value)}
                placeholder="Cloud & IT Infrastructure"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Invoice Date (YYYY-MM-DD) *
              </label>
              <input
                type="date"
                required
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Due Date (YYYY-MM-DD)
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Place of Supply
              </label>
              <input
                value={placeOfSupply}
                onChange={(e) => setPlaceOfSupply(e.target.value)}
                placeholder="29-Karnataka"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Transaction Context
              </label>
              <select
                value={transactionContext}
                onChange={(e) =>
                  setTransactionContext(e.target.value as TransactionContext)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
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
                Vendor State
              </label>
              <input
                value={vendorState}
                onChange={(e) => setVendorState(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="SGD">SGD (S$)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Recipient GSTIN
                </label>
                <input
                  maxLength={15}
                  value={recipientGstin}
                  onChange={(e) => setRecipientGstin(e.target.value.toUpperCase())}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs uppercase focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                Line Items &amp; GST Components
              </h3>
              <button
                type="button"
                onClick={addLineItem}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" /> Add Line
              </button>
            </div>

            <div className="space-y-3">
              {lineItems.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-200 bg-white p-3"
                >
                  <div className="grid gap-2 sm:grid-cols-12">
                    <div className="sm:col-span-6">
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        Description *
                      </label>
                      <input
                        required
                        value={item.description}
                        onChange={(e) =>
                          updateLineItem(idx, "description", e.target.value)
                        }
                        placeholder="Cloud Hosting & Support"
                        className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        HSN / SAC
                      </label>
                      <input
                        value={item.hsnSac}
                        onChange={(e) => updateLineItem(idx, "hsnSac", e.target.value)}
                        placeholder="998315"
                        className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div className="flex items-end justify-end sm:col-span-3">
                      {lineItems.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => removeLineItem(idx)}
                          className="inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      ) : null}
                    </div>

                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        Taxable Value
                      </label>
                      <input
                        value={item.taxableAmount}
                        onChange={(e) =>
                          updateLineItem(idx, "taxableAmount", e.target.value)
                        }
                        className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        CGST
                      </label>
                      <input
                        value={item.cgst}
                        onChange={(e) => updateLineItem(idx, "cgst", e.target.value)}
                        className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        SGST
                      </label>
                      <input
                        value={item.sgst}
                        onChange={(e) => updateLineItem(idx, "sgst", e.target.value)}
                        className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        IGST
                      </label>
                      <input
                        value={item.igst}
                        onChange={(e) => updateLineItem(idx, "igst", e.target.value)}
                        className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        Cess
                      </label>
                      <input
                        value={item.cess}
                        onChange={(e) => updateLineItem(idx, "cess", e.target.value)}
                        className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs">
              <div className="flex flex-wrap gap-3 text-slate-600 tabular-nums">
                <span>Taxable: {formatCurrency(taxableSum, currency)}</span>
                <span>CGST: {formatCurrency(cgstSum, currency)}</span>
                <span>SGST: {formatCurrency(sgstSum, currency)}</span>
                <span>IGST: {formatCurrency(igstSum, currency)}</span>
              </div>
              <div className="text-sm font-bold text-slate-900 tabular-nums">
                Computed Total: {formatCurrency(grandTotal, currency)}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Reviewer Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={reviewerNotes}
              onChange={(e) => setReviewerNotes(e.target.value)}
              placeholder="Any context for AP review..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {error}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? "Saving Bill..." : "Create Vendor Bill"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
