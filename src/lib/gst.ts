import type { TransactionContext } from "@/db/schema";
import { formatCurrency, sumBigInts } from "@/lib/money";

/**
 * Structural check for standard 15-character Indian GSTIN format.
 * Format check only — ClearLedger never claims portal verification or tax compliance.
 */
export const GSTIN_FORMAT_REGEX =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export function isValidGstinFormat(gstin: string): boolean {
  return GSTIN_FORMAT_REGEX.test(gstin.trim().toUpperCase());
}

export interface GstLineItemInput {
  description: string;
  hsnSac?: string | null;
  taxableAmountPaise: bigint;
  cgstPaise: bigint;
  sgstPaise: bigint;
  igstPaise: bigint;
  cessPaise: bigint;
  totalAmountPaise: bigint;
}

export interface GstReconciliationInput {
  currency: string;
  vendorGstin?: string | null;
  recipientGstin?: string | null;
  placeOfSupply?: string | null;
  transactionContext: TransactionContext;
  dueDate?: string | null;
  taxableAmountPaise: bigint;
  cgstPaise: bigint;
  sgstPaise: bigint;
  igstPaise: bigint;
  cessPaise: bigint;
  totalAmountPaise: bigint;
  lineItems?: readonly GstLineItemInput[];
}

export interface GstReconciliationResult {
  computedTotalPaise: bigint;
  headerMatchesArithmetic: boolean;
  lineItemsReconcile: boolean;
  requiresHumanReview: boolean;
  reviewFlags: string[];
  reviewReason: string | null;
}

/**
 * Deterministic GST arithmetic reconciliation and non-advisory review flagging.
 *
 * Important rules:
 * - Never infers CGST/SGST vs IGST applicability solely from GSTIN state codes.
 * - Never auto-rewrites tax components or makes legal/compliance determinations.
 * - Flags arithmetic discrepancies or uncertain tax context for human review.
 */
export function reconcileAndFlagBillGst(
  input: GstReconciliationInput,
): GstReconciliationResult {
  const flags: string[] = [];
  const currency = input.currency.toUpperCase();

  const computedTotalPaise =
    input.taxableAmountPaise +
    input.cgstPaise +
    input.sgstPaise +
    input.igstPaise +
    input.cessPaise;

  const headerMatchesArithmetic = computedTotalPaise === input.totalAmountPaise;
  if (!headerMatchesArithmetic) {
    flags.push(
      `Header arithmetic mismatch: taxable + taxes equals ${formatCurrency(computedTotalPaise, currency)}, stated total is ${formatCurrency(input.totalAmountPaise, currency)}.`,
    );
  }

  let lineItemsReconcile = true;
  if (input.lineItems && input.lineItems.length > 0) {
    for (let i = 0; i < input.lineItems.length; i++) {
      const item = input.lineItems[i];
      const expectedLineTotal =
        item.taxableAmountPaise +
        item.cgstPaise +
        item.sgstPaise +
        item.igstPaise +
        item.cessPaise;
      if (expectedLineTotal !== item.totalAmountPaise) {
        lineItemsReconcile = false;
        flags.push(
          `Line item #${i + 1} ("${item.description}") total mismatch: expected ${formatCurrency(expectedLineTotal, currency)}, got ${formatCurrency(item.totalAmountPaise, currency)}.`,
        );
      }
    }

    const sumTaxable = sumBigInts(input.lineItems.map((l) => l.taxableAmountPaise));
    const sumCgst = sumBigInts(input.lineItems.map((l) => l.cgstPaise));
    const sumSgst = sumBigInts(input.lineItems.map((l) => l.sgstPaise));
    const sumIgst = sumBigInts(input.lineItems.map((l) => l.igstPaise));
    const sumCess = sumBigInts(input.lineItems.map((l) => l.cessPaise));
    const sumTotal = sumBigInts(input.lineItems.map((l) => l.totalAmountPaise));

    if (
      sumTaxable !== input.taxableAmountPaise ||
      sumCgst !== input.cgstPaise ||
      sumSgst !== input.sgstPaise ||
      sumIgst !== input.igstPaise ||
      sumCess !== input.cessPaise ||
      sumTotal !== input.totalAmountPaise
    ) {
      lineItemsReconcile = false;
      flags.push(
        `Line items sum (${formatCurrency(sumTotal, currency)}) does not reconcile with bill header amounts (${formatCurrency(input.totalAmountPaise, currency)}).`,
      );
    }
  }

  const hasIntraTax = input.cgstPaise > 0n || input.sgstPaise > 0n;
  const hasInterTax = input.igstPaise > 0n;
  const hasAnyGst = hasIntraTax || hasInterTax || input.cessPaise > 0n;

  if (hasIntraTax && hasInterTax) {
    flags.push(
      "Both CGST/SGST and IGST are non-zero on the same invoice — verify tax breakdown and place of supply.",
    );
  }

  if (input.cgstPaise !== input.sgstPaise && hasIntraTax) {
    flags.push(
      `CGST (${formatCurrency(input.cgstPaise, currency)}) and SGST (${formatCurrency(input.sgstPaise, currency)}) are unequal — verify intra-state split.`,
    );
  }

  if (input.vendorGstin && !isValidGstinFormat(input.vendorGstin)) {
    flags.push(
      `Vendor GSTIN "${input.vendorGstin}" does not match standard 15-character GSTIN format — verify before approval.`,
    );
  }

  if (input.recipientGstin && !isValidGstinFormat(input.recipientGstin)) {
    flags.push(
      `Recipient GSTIN "${input.recipientGstin}" does not match standard 15-character GSTIN format — verify before approval.`,
    );
  }

  if (hasAnyGst && !input.vendorGstin && input.transactionContext !== "rcm_applicable") {
    flags.push(
      "GST amounts are recorded without a vendor GSTIN — confirm GSTIN or reverse-charge context.",
    );
  }

  if (hasAnyGst && input.transactionContext === "unknown") {
    flags.push(
      "Transaction context is unspecified while GST is recorded — confirm domestic B2B, RCM, or exempt context.",
    );
  }

  if (hasAnyGst && currency === "INR" && !input.placeOfSupply?.trim()) {
    flags.push(
      "Place of supply is missing for a GST-bearing INR invoice — confirm before approval.",
    );
  }

  if (currency !== "INR" && hasAnyGst) {
    flags.push(
      `Foreign currency (${currency}) invoice includes INR-style GST fields — verify tax handling manually.`,
    );
  }

  if (!input.dueDate) {
    flags.push("Due date is missing — verify vendor credit terms for payables aging.");
  }

  return {
    computedTotalPaise,
    headerMatchesArithmetic,
    lineItemsReconcile,
    requiresHumanReview: flags.length > 0,
    reviewFlags: flags,
    reviewReason: flags.length > 0 ? flags.join(" | ") : null,
  };
}
