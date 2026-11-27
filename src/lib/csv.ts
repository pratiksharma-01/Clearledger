import type { Bill } from "@/db/schema";
import { formatDateIN, minorToDecimalString } from "@/lib/money";

const CSV_HEADERS = [
  "Bill Code",
  "Vendor Legal Name",
  "Vendor GSTIN",
  "Vendor State",
  "Recipient GSTIN",
  "Place of Supply",
  "Transaction Context",
  "Invoice Number",
  "Invoice Date (DD/MM/YYYY)",
  "Due Date (DD/MM/YYYY)",
  "Currency",
  "Taxable Value",
  "CGST",
  "SGST",
  "IGST",
  "Cess",
  "Invoice Total",
  "Expense Category",
  "Status",
  "Payment Method",
  "UTR / Payment Reference",
  "Requires Human Review",
  "Review Flags",
  "Source",
  "Reviewer Notes",
] as const;

/**
 * Escape CSV field safely and neutralize spreadsheet formula injection (=, +, -, @, \t, \r).
 */
export function escapeCsvCell(raw: string | boolean | null | undefined): string {
  const str = raw === null || raw === undefined ? "" : String(raw);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Generate a CA-ready CSV export using bigint-safe exact decimal serialization.
 */
export function generateBillsCsv(billsList: readonly Bill[]): string {
  const rows: string[] = [CSV_HEADERS.map((h) => escapeCsvCell(h)).join(",")];

  for (const bill of billsList) {
    const currency = bill.currency;
    const row = [
      bill.billCode,
      bill.vendorLegalName,
      bill.vendorGstin ?? "",
      bill.vendorState ?? "",
      bill.recipientGstin ?? "",
      bill.placeOfSupply ?? "",
      bill.transactionContext,
      bill.invoiceNumber,
      formatDateIN(bill.invoiceDate),
      bill.dueDate ? formatDateIN(bill.dueDate) : "",
      currency,
      minorToDecimalString(bill.taxableAmountPaise, currency),
      minorToDecimalString(bill.cgstPaise, currency),
      minorToDecimalString(bill.sgstPaise, currency),
      minorToDecimalString(bill.igstPaise, currency),
      minorToDecimalString(bill.cessPaise, currency),
      minorToDecimalString(bill.totalAmountPaise, currency),
      bill.expenseCategory,
      bill.status,
      bill.paymentMethod ?? "",
      bill.paymentReference ?? "",
      bill.requiresHumanReview ? "YES" : "NO",
      (bill.reviewFlags ?? []).join("; "),
      bill.source,
      bill.reviewerNotes ?? "",
    ];
    rows.push(row.map((cell) => escapeCsvCell(cell)).join(","));
  }

  return rows.join("\r\n");
}
