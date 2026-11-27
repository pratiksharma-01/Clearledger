import { and, desc, eq, gte, ilike, lte, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  billAuditLogs,
  billLineItems,
  bills,
  vendors,
  workspaces,
  type Bill,
  type BillAuditLog,
  type BillLineItem,
  type BillSource,
  type BillStatus,
  type PaymentMethod,
  type TransactionContext,
  type Workspace,
} from "@/db/schema";
import { reconcileAndFlagBillGst, type GstLineItemInput } from "@/lib/gst";
import {
  formatCurrency,
  formatDateIN,
  formatDateTimeIST,
  getTodayIST,
  isBillDueWithinDaysIST,
  isBillOverdueIST,
  minorToDecimalString,
  parseFinancialYearRange,
  parseMajorToMinor,
} from "@/lib/money";
import {
  assertCanDeleteBill,
  assertCanTransitionStatus,
  assertCanUpdateFields,
  resolveInitialCreateStatus,
  type ActorContext,
} from "@/lib/rbac";

export class NotFoundError extends Error {
  readonly statusCode = 404;
  constructor(message: string) {
    super(message);
    this.name = "NotFoundError";
  }
}

export class DuplicateInvoiceError extends Error {
  readonly statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = "DuplicateInvoiceError";
  }
}

export interface SerializedLineItem {
  id: string;
  billId: string;
  description: string;
  hsnSac: string | null;
  quantity: string;
  unitPricePaise: string;
  unitPriceFormatted: string;
  taxableAmountPaise: string;
  taxableAmountFormatted: string;
  cgstPaise: string;
  sgstPaise: string;
  igstPaise: string;
  cessPaise: string;
  totalAmountPaise: string;
  totalAmountFormatted: string;
  sortOrder: number;
}

export interface SerializedAuditLog {
  id: string;
  billId: string;
  actorType: string;
  actorRole: string;
  actorLabel: string;
  action: string;
  beforeState: Record<string, unknown> | null;
  afterState: Record<string, unknown> | null;
  summary: string;
  createdAt: string;
  createdAtIST: string;
}

export interface SerializedBill {
  id: string;
  billCode: string;
  workspaceId: string;
  vendorId: string | null;
  vendorLegalName: string;
  vendorGstin: string | null;
  vendorAddress: string | null;
  vendorState: string | null;
  recipientGstin: string | null;
  placeOfSupply: string | null;
  transactionContext: TransactionContext;
  invoiceNumber: string;
  invoiceDate: string;
  invoiceDateIN: string;
  dueDate: string | null;
  dueDateIN: string;
  currency: string;
  taxableAmountPaise: string;
  taxableAmountDecimal: string;
  taxableAmountFormatted: string;
  cgstPaise: string;
  cgstFormatted: string;
  sgstPaise: string;
  sgstFormatted: string;
  igstPaise: string;
  igstFormatted: string;
  cessPaise: string;
  cessFormatted: string;
  totalAmountPaise: string;
  totalAmountDecimal: string;
  totalAmountFormatted: string;
  expenseCategory: string;
  status: BillStatus;
  requiresHumanReview: boolean;
  reviewReason: string | null;
  reviewFlags: string[];
  isOverdue: boolean;
  isDueIn7Days: boolean;
  paymentMethod: PaymentMethod | null;
  paymentReference: string | null;
  paidAt: string | null;
  paidAtIST: string;
  reviewerNotes: string | null;
  source: BillSource;
  isSyntheticDemo: boolean;
  createdAt: string;
  createdAtIST: string;
  updatedAt: string;
  updatedAtIST: string;
}

export interface CurrencySummaryBucket {
  currency: string;
  totalOutstandingPaise: string;
  totalOutstandingFormatted: string;
  pendingReviewCount: number;
  pendingReviewPaise: string;
  pendingReviewFormatted: string;
  approvedCount: number;
  approvedPaise: string;
  approvedFormatted: string;
  overdueCount: number;
  overduePaise: string;
  overdueFormatted: string;
  dueNext7DaysCount: number;
  dueNext7DaysPaise: string;
  dueNext7DaysFormatted: string;
  paidCount: number;
  paidPaise: string;
  paidFormatted: string;
  needsReviewCount: number;
  gstBreakdown: {
    taxablePaise: string;
    taxableFormatted: string;
    cgstPaise: string;
    cgstFormatted: string;
    sgstPaise: string;
    sgstFormatted: string;
    igstPaise: string;
    igstFormatted: string;
    cessPaise: string;
    cessFormatted: string;
  };
  vendorOutstanding: Array<{
    vendorLegalName: string;
    vendorGstin: string | null;
    billCount: number;
    outstandingPaise: string;
    outstandingFormatted: string;
  }>;
}

export interface ApSummaryResult {
  workspace: {
    id: string;
    slug: string;
    name: string;
    gstin: string | null;
    stateName: string;
    defaultCurrency: string;
  };
  totalBillsCount: number;
  byCurrency: CurrencySummaryBucket[];
}

export function serializeBill(bill: Bill, todayIST = getTodayIST()): SerializedBill {
  const c = bill.currency;
  return {
    id: bill.id,
    billCode: bill.billCode,
    workspaceId: bill.workspaceId,
    vendorId: bill.vendorId,
    vendorLegalName: bill.vendorLegalName,
    vendorGstin: bill.vendorGstin,
    vendorAddress: bill.vendorAddress,
    vendorState: bill.vendorState,
    recipientGstin: bill.recipientGstin,
    placeOfSupply: bill.placeOfSupply,
    transactionContext: bill.transactionContext,
    invoiceNumber: bill.invoiceNumber,
    invoiceDate: bill.invoiceDate,
    invoiceDateIN: formatDateIN(bill.invoiceDate),
    dueDate: bill.dueDate,
    dueDateIN: bill.dueDate ? formatDateIN(bill.dueDate) : "—",
    currency: c,
    taxableAmountPaise: bill.taxableAmountPaise.toString(),
    taxableAmountDecimal: minorToDecimalString(bill.taxableAmountPaise, c),
    taxableAmountFormatted: formatCurrency(bill.taxableAmountPaise, c),
    cgstPaise: bill.cgstPaise.toString(),
    cgstFormatted: formatCurrency(bill.cgstPaise, c),
    sgstPaise: bill.sgstPaise.toString(),
    sgstFormatted: formatCurrency(bill.sgstPaise, c),
    igstPaise: bill.igstPaise.toString(),
    igstFormatted: formatCurrency(bill.igstPaise, c),
    cessPaise: bill.cessPaise.toString(),
    cessFormatted: formatCurrency(bill.cessPaise, c),
    totalAmountPaise: bill.totalAmountPaise.toString(),
    totalAmountDecimal: minorToDecimalString(bill.totalAmountPaise, c),
    totalAmountFormatted: formatCurrency(bill.totalAmountPaise, c),
    expenseCategory: bill.expenseCategory,
    status: bill.status,
    requiresHumanReview: bill.requiresHumanReview,
    reviewReason: bill.reviewReason,
    reviewFlags: bill.reviewFlags ?? [],
    isOverdue: isBillOverdueIST(bill.dueDate, bill.status, todayIST),
    isDueIn7Days: isBillDueWithinDaysIST(bill.dueDate, bill.status, 7, todayIST),
    paymentMethod: bill.paymentMethod,
    paymentReference: bill.paymentReference,
    paidAt: bill.paidAt ? bill.paidAt.toISOString() : null,
    paidAtIST: formatDateTimeIST(bill.paidAt),
    reviewerNotes: bill.reviewerNotes,
    source: bill.source,
    isSyntheticDemo: bill.isSyntheticDemo,
    createdAt: bill.createdAt.toISOString(),
    createdAtIST: formatDateTimeIST(bill.createdAt),
    updatedAt: bill.updatedAt.toISOString(),
    updatedAtIST: formatDateTimeIST(bill.updatedAt),
  };
}

export function serializeLineItem(
  item: BillLineItem,
  currency: string,
): SerializedLineItem {
  return {
    id: item.id,
    billId: item.billId,
    description: item.description,
    hsnSac: item.hsnSac,
    quantity: item.quantity,
    unitPricePaise: item.unitPricePaise.toString(),
    unitPriceFormatted: formatCurrency(item.unitPricePaise, currency),
    taxableAmountPaise: item.taxableAmountPaise.toString(),
    taxableAmountFormatted: formatCurrency(item.taxableAmountPaise, currency),
    cgstPaise: item.cgstPaise.toString(),
    sgstPaise: item.sgstPaise.toString(),
    igstPaise: item.igstPaise.toString(),
    cessPaise: item.cessPaise.toString(),
    totalAmountPaise: item.totalAmountPaise.toString(),
    totalAmountFormatted: formatCurrency(item.totalAmountPaise, currency),
    sortOrder: item.sortOrder,
  };
}

export function serializeAuditLog(log: BillAuditLog): SerializedAuditLog {
  return {
    id: log.id,
    billId: log.billId,
    actorType: log.actorType,
    actorRole: log.actorRole,
    actorLabel: log.actorLabel,
    action: log.action,
    beforeState: log.beforeState,
    afterState: log.afterState,
    summary: log.summary,
    createdAt: log.createdAt.toISOString(),
    createdAtIST: formatDateTimeIST(log.createdAt),
  };
}

/**
 * Pure aggregation helper for AP Summary grouped cleanly by currency.
 */
export function computeApSummaryFromBills(
  workspace: Workspace,
  billsList: readonly Bill[],
  todayIST = getTodayIST(),
): ApSummaryResult {
  const byCurrencyMap = new Map<string, Bill[]>();
  for (const bill of billsList) {
    const code = bill.currency.toUpperCase();
    const list = byCurrencyMap.get(code) ?? [];
    list.push(bill);
    byCurrencyMap.set(code, list);
  }

  // Ensure INR appears first when present.
  const sortedCurrencies = Array.from(byCurrencyMap.keys()).sort((a, b) => {
    if (a === "INR") return -1;
    if (b === "INR") return 1;
    return a.localeCompare(b);
  });

  const byCurrency: CurrencySummaryBucket[] = sortedCurrencies.map((currency) => {
    const group = byCurrencyMap.get(currency) ?? [];
    let totalOutstanding = 0n;
    let pendingReviewCount = 0;
    let pendingReviewPaise = 0n;
    let approvedCount = 0;
    let approvedPaise = 0n;
    let overdueCount = 0;
    let overduePaise = 0n;
    let dueNext7Count = 0;
    let dueNext7Paise = 0n;
    let paidCount = 0;
    let paidPaise = 0n;
    let needsReviewCount = 0;

    let taxableSum = 0n;
    let cgstSum = 0n;
    let sgstSum = 0n;
    let igstSum = 0n;
    let cessSum = 0n;

    const vendorMap = new Map<
      string,
      { vendorLegalName: string; vendorGstin: string | null; billCount: number; outstanding: bigint }
    >();

    for (const bill of group) {
      const isOutstanding =
        bill.status === "draft" ||
        bill.status === "pending_review" ||
        bill.status === "approved";

      if (isOutstanding) {
        totalOutstanding += bill.totalAmountPaise;
        const vKey = bill.vendorLegalName.toLowerCase();
        const existingVendor = vendorMap.get(vKey);
        if (existingVendor) {
          existingVendor.billCount += 1;
          existingVendor.outstanding += bill.totalAmountPaise;
        } else {
          vendorMap.set(vKey, {
            vendorLegalName: bill.vendorLegalName,
            vendorGstin: bill.vendorGstin,
            billCount: 1,
            outstanding: bill.totalAmountPaise,
          });
        }
      }

      if (bill.status === "pending_review") {
        pendingReviewCount += 1;
        pendingReviewPaise += bill.totalAmountPaise;
      } else if (bill.status === "approved") {
        approvedCount += 1;
        approvedPaise += bill.totalAmountPaise;
      } else if (bill.status === "paid") {
        paidCount += 1;
        paidPaise += bill.totalAmountPaise;
      }

      if (isBillOverdueIST(bill.dueDate, bill.status, todayIST)) {
        overdueCount += 1;
        overduePaise += bill.totalAmountPaise;
      }

      if (isBillDueWithinDaysIST(bill.dueDate, bill.status, 7, todayIST)) {
        dueNext7Count += 1;
        dueNext7Paise += bill.totalAmountPaise;
      }

      if (bill.requiresHumanReview) {
        needsReviewCount += 1;
      }

      if (bill.status !== "rejected") {
        taxableSum += bill.taxableAmountPaise;
        cgstSum += bill.cgstPaise;
        sgstSum += bill.sgstPaise;
        igstSum += bill.igstPaise;
        cessSum += bill.cessPaise;
      }
    }

    const vendorOutstanding = Array.from(vendorMap.values())
      .sort((a, b) => (b.outstanding > a.outstanding ? 1 : b.outstanding < a.outstanding ? -1 : 0))
      .slice(0, 8)
      .map((v) => ({
        vendorLegalName: v.vendorLegalName,
        vendorGstin: v.vendorGstin,
        billCount: v.billCount,
        outstandingPaise: v.outstanding.toString(),
        outstandingFormatted: formatCurrency(v.outstanding, currency),
      }));

    return {
      currency,
      totalOutstandingPaise: totalOutstanding.toString(),
      totalOutstandingFormatted: formatCurrency(totalOutstanding, currency),
      pendingReviewCount,
      pendingReviewPaise: pendingReviewPaise.toString(),
      pendingReviewFormatted: formatCurrency(pendingReviewPaise, currency),
      approvedCount,
      approvedPaise: approvedPaise.toString(),
      approvedFormatted: formatCurrency(approvedPaise, currency),
      overdueCount,
      overduePaise: overduePaise.toString(),
      overdueFormatted: formatCurrency(overduePaise, currency),
      dueNext7DaysCount: dueNext7Count,
      dueNext7DaysPaise: dueNext7Paise.toString(),
      dueNext7DaysFormatted: formatCurrency(dueNext7Paise, currency),
      paidCount,
      paidPaise: paidPaise.toString(),
      paidFormatted: formatCurrency(paidPaise, currency),
      needsReviewCount,
      gstBreakdown: {
        taxablePaise: taxableSum.toString(),
        taxableFormatted: formatCurrency(taxableSum, currency),
        cgstPaise: cgstSum.toString(),
        cgstFormatted: formatCurrency(cgstSum, currency),
        sgstPaise: sgstSum.toString(),
        sgstFormatted: formatCurrency(sgstSum, currency),
        igstPaise: igstSum.toString(),
        igstFormatted: formatCurrency(igstSum, currency),
        cessPaise: cessSum.toString(),
        cessFormatted: formatCurrency(cessSum, currency),
      },
      vendorOutstanding,
    };
  });

  return {
    workspace: {
      id: workspace.id,
      slug: workspace.slug,
      name: workspace.name,
      gstin: workspace.gstin,
      stateName: workspace.stateName,
      defaultCurrency: workspace.defaultCurrency,
    },
    totalBillsCount: billsList.length,
    byCurrency,
  };
}

export async function ensureDemoWorkspace(
  workspaceSlug = "kaveri-digital-studio",
): Promise<Workspace> {
  const db = getDb();
  const existing = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.slug, workspaceSlug))
    .limit(1);

  if (existing[0]) {
    return existing[0];
  }

  const inserted = await db
    .insert(workspaces)
    .values({
      slug: workspaceSlug,
      name: "Kaveri Digital Studio Pvt Ltd",
      gstin: "29AABCK1234F1Z5",
      stateName: "Karnataka",
      stateCode: "29",
      defaultCurrency: "INR",
      financialYearStartMonth: 4,
      isSyntheticDemo: true,
    })
    .onConflictDoNothing()
    .returning();

  if (inserted[0]) return inserted[0];

  const retry = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.slug, workspaceSlug))
    .limit(1);

  if (!retry[0]) {
    throw new Error("Failed to initialize demonstration workspace.");
  }
  return retry[0];
}

async function generateNextBillCode(workspaceId: string): Promise<string> {
  const db = getDb();
  const rows = await db
    .select({ billCode: bills.billCode })
    .from(bills)
    .where(eq(bills.workspaceId, workspaceId));

  let maxNum = 1000;
  for (const r of rows) {
    const match = /^CL-(\d+)$/.exec(r.billCode);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `CL-${maxNum + 1}`;
}

export interface CreateBillServiceInput {
  vendorLegalName: string;
  vendorGstin?: string | null;
  vendorAddress?: string | null;
  vendorState?: string | null;
  recipientGstin?: string | null;
  placeOfSupply?: string | null;
  transactionContext?: TransactionContext;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate?: string | null;
  currency?: string;
  taxableAmount: string | number;
  cgst?: string | number;
  sgst?: string | number;
  igst?: string | number;
  cess?: string | number;
  totalAmount: string | number;
  expenseCategory: string;
  status?: BillStatus;
  reviewerNotes?: string | null;
  source: BillSource;
  lineItems?: Array<{
    description: string;
    hsnSac?: string | null;
    quantity?: number | string;
    unitPrice?: string | number;
    taxableAmount: string | number;
    cgst?: string | number;
    sgst?: string | number;
    igst?: string | number;
    cess?: string | number;
    totalAmount: string | number;
  }>;
}

export async function createBillRecord(
  workspaceSlug: string,
  actor: ActorContext,
  input: CreateBillServiceInput,
): Promise<{
  bill: SerializedBill;
  lineItems: SerializedLineItem[];
  auditLogs: SerializedAuditLog[];
}> {
  const db = getDb();
  const workspace = await ensureDemoWorkspace(workspaceSlug);
  const currency = (input.currency ?? workspace.defaultCurrency ?? "INR").toUpperCase();
  const status = resolveInitialCreateStatus(actor, input.status);

  // Duplicate invoice check per workspace + vendor + invoice number
  const duplicate = await db
    .select({ id: bills.id, billCode: bills.billCode })
    .from(bills)
    .where(
      and(
        eq(bills.workspaceId, workspace.id),
        sql`lower(${bills.vendorLegalName}) = lower(${input.vendorLegalName})`,
        sql`lower(${bills.invoiceNumber}) = lower(${input.invoiceNumber})`,
      ),
    )
    .limit(1);

  if (duplicate[0]) {
    throw new DuplicateInvoiceError(
      `Duplicate invoice detected: vendor "${input.vendorLegalName}" with invoice "${input.invoiceNumber}" already exists as ${duplicate[0].billCode}.`,
    );
  }

  const taxablePaise = parseMajorToMinor(input.taxableAmount, currency);
  const cgstPaise = parseMajorToMinor(input.cgst ?? 0, currency);
  const sgstPaise = parseMajorToMinor(input.sgst ?? 0, currency);
  const igstPaise = parseMajorToMinor(input.igst ?? 0, currency);
  const cessPaise = parseMajorToMinor(input.cess ?? 0, currency);
  const totalPaise = parseMajorToMinor(input.totalAmount, currency);

  const normalizedLineItems = (input.lineItems ?? []).map((item, idx) => {
    const lineTaxable = parseMajorToMinor(item.taxableAmount, currency);
    const lineUnitPrice =
      item.unitPrice !== undefined
        ? parseMajorToMinor(item.unitPrice, currency)
        : lineTaxable;
    const lineCgst = parseMajorToMinor(item.cgst ?? 0, currency);
    const lineSgst = parseMajorToMinor(item.sgst ?? 0, currency);
    const lineIgst = parseMajorToMinor(item.igst ?? 0, currency);
    const lineCess = parseMajorToMinor(item.cess ?? 0, currency);
    const lineTotal = parseMajorToMinor(item.totalAmount, currency);
    return {
      description: item.description,
      hsnSac: item.hsnSac?.trim() || null,
      quantity: item.quantity !== undefined ? String(item.quantity) : "1",
      unitPricePaise: lineUnitPrice,
      taxableAmountPaise: lineTaxable,
      cgstPaise: lineCgst,
      sgstPaise: lineSgst,
      igstPaise: lineIgst,
      cessPaise: lineCess,
      totalAmountPaise: lineTotal,
      sortOrder: idx,
    };
  });

  const gstCheck = reconcileAndFlagBillGst({
    currency,
    vendorGstin: input.vendorGstin?.trim().toUpperCase() || null,
    recipientGstin:
      input.recipientGstin?.trim().toUpperCase() || workspace.gstin || null,
    placeOfSupply: input.placeOfSupply?.trim() || null,
    transactionContext: input.transactionContext ?? "unknown",
    dueDate: input.dueDate ?? null,
    taxableAmountPaise: taxablePaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
    cessPaise,
    totalAmountPaise: totalPaise,
    lineItems: normalizedLineItems satisfies GstLineItemInput[],
  });

  // Upsert vendor record inside the workspace
  let vendorId: string | null = null;
  const existingVendor = await db
    .select()
    .from(vendors)
    .where(
      and(
        eq(vendors.workspaceId, workspace.id),
        sql`lower(${vendors.legalName}) = lower(${input.vendorLegalName})`,
      ),
    )
    .limit(1);

  if (existingVendor[0]) {
    vendorId = existingVendor[0].id;
  } else {
    const stateCode =
      input.vendorGstin && /^[0-9]{2}/.test(input.vendorGstin.trim())
        ? input.vendorGstin.trim().slice(0, 2)
        : null;
    const insertedVendor = await db
      .insert(vendors)
      .values({
        workspaceId: workspace.id,
        legalName: input.vendorLegalName.trim(),
        gstin: input.vendorGstin?.trim().toUpperCase() || null,
        address: input.vendorAddress?.trim() || null,
        stateName: input.vendorState?.trim() || null,
        stateCode,
        defaultCategory: input.expenseCategory.trim(),
        isSyntheticDemo: true,
      })
      .returning();
    vendorId = insertedVendor[0]?.id ?? null;
  }

  const billCode = await generateNextBillCode(workspace.id);
  const [createdBill] = await db
    .insert(bills)
    .values({
      billCode,
      workspaceId: workspace.id,
      vendorId,
      vendorLegalName: input.vendorLegalName.trim(),
      vendorGstin: input.vendorGstin?.trim().toUpperCase() || null,
      vendorAddress: input.vendorAddress?.trim() || null,
      vendorState: input.vendorState?.trim() || null,
      recipientGstin:
        input.recipientGstin?.trim().toUpperCase() || workspace.gstin || null,
      placeOfSupply: input.placeOfSupply?.trim() || null,
      transactionContext: input.transactionContext ?? "unknown",
      invoiceNumber: input.invoiceNumber.trim(),
      invoiceDate: input.invoiceDate,
      dueDate: input.dueDate ?? null,
      currency,
      taxableAmountPaise: taxablePaise,
      cgstPaise,
      sgstPaise,
      igstPaise,
      cessPaise,
      totalAmountPaise: totalPaise,
      expenseCategory: input.expenseCategory.trim(),
      status,
      requiresHumanReview: gstCheck.requiresHumanReview,
      reviewReason: gstCheck.reviewReason,
      reviewFlags: gstCheck.reviewFlags,
      reviewerNotes: input.reviewerNotes?.trim() || null,
      source: input.source,
      isSyntheticDemo: true,
    })
    .returning();

  let insertedItems: BillLineItem[] = [];
  if (normalizedLineItems.length > 0) {
    insertedItems = await db
      .insert(billLineItems)
      .values(
        normalizedLineItems.map((item) => ({
          billId: createdBill.id,
          ...item,
        })),
      )
      .returning();
  }

  const [createdAudit] = await db
    .insert(billAuditLogs)
    .values({
      billId: createdBill.id,
      workspaceId: workspace.id,
      actorType: actor.actorType,
      actorRole: actor.actorRole,
      actorLabel: actor.actorLabel,
      action: gstCheck.requiresHumanReview ? "flagged_for_review" : "created",
      beforeState: null,
      afterState: {
        billCode: createdBill.billCode,
        status: createdBill.status,
        currency: createdBill.currency,
        totalAmountPaise: createdBill.totalAmountPaise.toString(),
        requiresHumanReview: createdBill.requiresHumanReview,
      },
      summary: `Created ${createdBill.billCode} (${createdBill.vendorLegalName}, ${formatCurrency(createdBill.totalAmountPaise, createdBill.currency)}) via ${actor.actorLabel}.${gstCheck.requiresHumanReview ? ` Flagged for human review (${gstCheck.reviewFlags.length} flag(s)).` : ""}`,
    })
    .returning();

  return {
    bill: serializeBill(createdBill),
    lineItems: insertedItems.map((item) => serializeLineItem(item, createdBill.currency)),
    auditLogs: [serializeAuditLog(createdAudit)],
  };
}

export interface ListBillsFilters {
  status?: BillStatus;
  vendorQuery?: string;
  search?: string;
  expenseCategory?: string;
  source?: BillSource;
  financialYear?: string;
  isSyntheticDemo?: boolean;
  needsReviewOnly?: boolean;
  overdueOnly?: boolean;
  limit?: number;
}

export async function listBillsInWorkspace(
  workspaceSlug: string,
  filters: ListBillsFilters = {},
): Promise<{
  bills: SerializedBill[];
  summary: ApSummaryResult;
}> {
  const db = getDb();
  const workspace = await ensureDemoWorkspace(workspaceSlug);
  const todayIST = getTodayIST();

  const allWorkspaceBills = await db
    .select()
    .from(bills)
    .where(eq(bills.workspaceId, workspace.id))
    .orderBy(desc(bills.createdAt));

  const summary = computeApSummaryFromBills(workspace, allWorkspaceBills, todayIST);

  const conditions = [eq(bills.workspaceId, workspace.id)];
  if (filters.status) {
    conditions.push(eq(bills.status, filters.status));
  }
  if (filters.vendorQuery?.trim()) {
    conditions.push(ilike(bills.vendorLegalName, `%${filters.vendorQuery.trim()}%`));
  }
  if (filters.expenseCategory) {
    conditions.push(eq(bills.expenseCategory, filters.expenseCategory));
  }
  if (filters.source) {
    conditions.push(eq(bills.source, filters.source));
  }
  if (filters.isSyntheticDemo !== undefined) {
    conditions.push(eq(bills.isSyntheticDemo, filters.isSyntheticDemo));
  }
  if (filters.financialYear?.trim()) {
    const range = parseFinancialYearRange(filters.financialYear);
    conditions.push(gte(bills.invoiceDate, range.startDate));
    conditions.push(lte(bills.invoiceDate, range.endDate));
  }
  if (filters.needsReviewOnly) {
    conditions.push(eq(bills.requiresHumanReview, true));
  }
  if (filters.search?.trim()) {
    const pattern = `%${filters.search.trim()}%`;
    const searchCond = or(
      ilike(bills.billCode, pattern),
      ilike(bills.vendorLegalName, pattern),
      ilike(bills.vendorGstin, pattern),
      ilike(bills.invoiceNumber, pattern),
      ilike(bills.paymentReference, pattern),
    );
    if (searchCond) conditions.push(searchCond);
  }

  let filtered = await db
    .select()
    .from(bills)
    .where(and(...conditions))
    .orderBy(desc(bills.createdAt));

  if (filters.overdueOnly) {
    filtered = filtered.filter((b) => isBillOverdueIST(b.dueDate, b.status, todayIST));
  }

  if (filters.limit && filters.limit > 0) {
    filtered = filtered.slice(0, filters.limit);
  }

  return {
    bills: filtered.map((b) => serializeBill(b, todayIST)),
    summary,
  };
}

export async function findBillByIdOrCode(
  workspaceId: string,
  idOrCode: string,
): Promise<Bill> {
  const db = getDb();
  const trimmed = idOrCode.trim();
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      trimmed,
    );

  const rows = await db
    .select()
    .from(bills)
    .where(
      and(
        eq(bills.workspaceId, workspaceId),
        isUuid
          ? eq(bills.id, trimmed)
          : sql`lower(${bills.billCode}) = lower(${trimmed})`,
      ),
    )
    .limit(1);

  if (!rows[0]) {
    throw new NotFoundError(`Bill "${idOrCode}" was not found in this workspace.`);
  }
  return rows[0];
}

export async function getBillDetailInWorkspace(
  workspaceSlug: string,
  idOrCode: string,
): Promise<{
  bill: SerializedBill;
  lineItems: SerializedLineItem[];
  auditLogs: SerializedAuditLog[];
}> {
  const db = getDb();
  const workspace = await ensureDemoWorkspace(workspaceSlug);
  const bill = await findBillByIdOrCode(workspace.id, idOrCode);

  const [items, logs] = await Promise.all([
    db
      .select()
      .from(billLineItems)
      .where(eq(billLineItems.billId, bill.id))
      .orderBy(billLineItems.sortOrder),
    db
      .select()
      .from(billAuditLogs)
      .where(eq(billAuditLogs.billId, bill.id))
      .orderBy(desc(billAuditLogs.createdAt)),
  ]);

  return {
    bill: serializeBill(bill),
    lineItems: items.map((i) => serializeLineItem(i, bill.currency)),
    auditLogs: logs.map((l) => serializeAuditLog(l)),
  };
}

export interface UpdateBillServiceInput {
  vendorLegalName?: string;
  vendorGstin?: string | null;
  vendorAddress?: string | null;
  vendorState?: string | null;
  recipientGstin?: string | null;
  placeOfSupply?: string | null;
  transactionContext?: TransactionContext;
  invoiceNumber?: string;
  invoiceDate?: string;
  dueDate?: string | null;
  currency?: string;
  taxableAmount?: string | number;
  cgst?: string | number;
  sgst?: string | number;
  igst?: string | number;
  cess?: string | number;
  totalAmount?: string | number;
  expenseCategory?: string;
  reviewerNotes?: string | null;
  status?: BillStatus;
  paymentMethod?: PaymentMethod | null;
  paymentReference?: string | null;
  lineItems?: CreateBillServiceInput["lineItems"];
}

export async function updateBillInWorkspace(
  workspaceSlug: string,
  idOrCode: string,
  actor: ActorContext,
  input: UpdateBillServiceInput,
): Promise<{
  bill: SerializedBill;
  lineItems: SerializedLineItem[];
  auditLogs: SerializedAuditLog[];
}> {
  const db = getDb();
  const workspace = await ensureDemoWorkspace(workspaceSlug);
  const existing = await findBillByIdOrCode(workspace.id, idOrCode);

  const touchedFields = Object.entries(input)
    .filter(([, val]) => val !== undefined)
    .map(([key]) => key);

  try {
    assertCanUpdateFields(
      actor,
      existing.status,
      touchedFields.filter((f) => f !== "status"),
    );

    if (input.status !== undefined && input.status !== existing.status) {
      const effectivePaymentRef =
        input.paymentReference !== undefined
          ? input.paymentReference
          : existing.paymentReference;
      assertCanTransitionStatus(
        actor,
        existing.status,
        input.status,
        effectivePaymentRef,
      );
    }
  } catch (err) {
    await db.insert(billAuditLogs).values({
      billId: existing.id,
      workspaceId: workspace.id,
      actorType: actor.actorType,
      actorRole: actor.actorRole,
      actorLabel: actor.actorLabel,
      action: "unauthorized_attempt",
      beforeState: {
        status: existing.status,
        paymentReference: existing.paymentReference,
      },
      afterState: { attemptedFields: touchedFields, attemptedStatus: input.status ?? null },
      summary: `Blocked unauthorized update attempt on ${existing.billCode} by ${actor.actorLabel}: ${err instanceof Error ? err.message : "Permission denied"}`,
    });
    throw err;
  }

  const nextCurrency = (input.currency ?? existing.currency).toUpperCase();
  const nextTaxable =
    input.taxableAmount !== undefined
      ? parseMajorToMinor(input.taxableAmount, nextCurrency)
      : existing.taxableAmountPaise;
  const nextCgst =
    input.cgst !== undefined
      ? parseMajorToMinor(input.cgst, nextCurrency)
      : existing.cgstPaise;
  const nextSgst =
    input.sgst !== undefined
      ? parseMajorToMinor(input.sgst, nextCurrency)
      : existing.sgstPaise;
  const nextIgst =
    input.igst !== undefined
      ? parseMajorToMinor(input.igst, nextCurrency)
      : existing.igstPaise;
  const nextCess =
    input.cess !== undefined
      ? parseMajorToMinor(input.cess, nextCurrency)
      : existing.cessPaise;
  const nextTotal =
    input.totalAmount !== undefined
      ? parseMajorToMinor(input.totalAmount, nextCurrency)
      : existing.totalAmountPaise;

  const existingLineItems = await db
    .select()
    .from(billLineItems)
    .where(eq(billLineItems.billId, existing.id))
    .orderBy(billLineItems.sortOrder);

  const normalizedLineItems =
    input.lineItems !== undefined
      ? input.lineItems.map((item, idx) => {
          const lineTaxable = parseMajorToMinor(item.taxableAmount, nextCurrency);
          return {
            description: item.description,
            hsnSac: item.hsnSac?.trim() || null,
            quantity: item.quantity !== undefined ? String(item.quantity) : "1",
            unitPricePaise:
              item.unitPrice !== undefined
                ? parseMajorToMinor(item.unitPrice, nextCurrency)
                : lineTaxable,
            taxableAmountPaise: lineTaxable,
            cgstPaise: parseMajorToMinor(item.cgst ?? 0, nextCurrency),
            sgstPaise: parseMajorToMinor(item.sgst ?? 0, nextCurrency),
            igstPaise: parseMajorToMinor(item.igst ?? 0, nextCurrency),
            cessPaise: parseMajorToMinor(item.cess ?? 0, nextCurrency),
            totalAmountPaise: parseMajorToMinor(item.totalAmount, nextCurrency),
            sortOrder: idx,
          };
        })
      : existingLineItems.map((item) => ({
          description: item.description,
          hsnSac: item.hsnSac,
          quantity: item.quantity,
          unitPricePaise: item.unitPricePaise,
          taxableAmountPaise: item.taxableAmountPaise,
          cgstPaise: item.cgstPaise,
          sgstPaise: item.sgstPaise,
          igstPaise: item.igstPaise,
          cessPaise: item.cessPaise,
          totalAmountPaise: item.totalAmountPaise,
          sortOrder: item.sortOrder,
        }));

  const nextVendorGstin =
    input.vendorGstin !== undefined
      ? input.vendorGstin?.trim().toUpperCase() || null
      : existing.vendorGstin;
  const nextRecipientGstin =
    input.recipientGstin !== undefined
      ? input.recipientGstin?.trim().toUpperCase() || null
      : existing.recipientGstin;
  const nextPlaceOfSupply =
    input.placeOfSupply !== undefined
      ? input.placeOfSupply?.trim() || null
      : existing.placeOfSupply;
  const nextTransactionContext =
    input.transactionContext ?? existing.transactionContext;
  const nextDueDate =
    input.dueDate !== undefined ? input.dueDate : existing.dueDate;

  const gstCheck = reconcileAndFlagBillGst({
    currency: nextCurrency,
    vendorGstin: nextVendorGstin,
    recipientGstin: nextRecipientGstin,
    placeOfSupply: nextPlaceOfSupply,
    transactionContext: nextTransactionContext,
    dueDate: nextDueDate,
    taxableAmountPaise: nextTaxable,
    cgstPaise: nextCgst,
    sgstPaise: nextSgst,
    igstPaise: nextIgst,
    cessPaise: nextCess,
    totalAmountPaise: nextTotal,
    lineItems: normalizedLineItems,
  });

  const nextStatus = input.status ?? existing.status;
  const nextPaymentMethod =
    input.paymentMethod !== undefined ? input.paymentMethod : existing.paymentMethod;
  const nextPaymentReference =
    input.paymentReference !== undefined
      ? input.paymentReference?.trim() || null
      : existing.paymentReference;
  const nextPaidAt =
    nextStatus === "paid" && existing.status !== "paid"
      ? new Date()
      : existing.paidAt;

  const [updated] = await db
    .update(bills)
    .set({
      vendorLegalName: input.vendorLegalName?.trim() ?? existing.vendorLegalName,
      vendorGstin: nextVendorGstin,
      vendorAddress:
        input.vendorAddress !== undefined
          ? input.vendorAddress?.trim() || null
          : existing.vendorAddress,
      vendorState:
        input.vendorState !== undefined
          ? input.vendorState?.trim() || null
          : existing.vendorState,
      recipientGstin: nextRecipientGstin,
      placeOfSupply: nextPlaceOfSupply,
      transactionContext: nextTransactionContext,
      invoiceNumber: input.invoiceNumber?.trim() ?? existing.invoiceNumber,
      invoiceDate: input.invoiceDate ?? existing.invoiceDate,
      dueDate: nextDueDate,
      currency: nextCurrency,
      taxableAmountPaise: nextTaxable,
      cgstPaise: nextCgst,
      sgstPaise: nextSgst,
      igstPaise: nextIgst,
      cessPaise: nextCess,
      totalAmountPaise: nextTotal,
      expenseCategory: input.expenseCategory?.trim() ?? existing.expenseCategory,
      reviewerNotes:
        input.reviewerNotes !== undefined
          ? input.reviewerNotes?.trim() || null
          : existing.reviewerNotes,
      status: nextStatus,
      paymentMethod: nextPaymentMethod,
      paymentReference: nextPaymentReference,
      paidAt: nextPaidAt,
      requiresHumanReview: gstCheck.requiresHumanReview,
      reviewReason: gstCheck.reviewReason,
      reviewFlags: gstCheck.reviewFlags,
      updatedAt: new Date(),
    })
    .where(eq(bills.id, existing.id))
    .returning();

  if (input.lineItems !== undefined) {
    await db.delete(billLineItems).where(eq(billLineItems.billId, existing.id));
    if (normalizedLineItems.length > 0) {
      await db.insert(billLineItems).values(
        normalizedLineItems.map((item) => ({
          billId: existing.id,
          ...item,
        })),
      );
    }
  }

  const action =
    nextStatus !== existing.status
      ? nextStatus === "paid"
        ? "payment_recorded"
        : "status_changed"
      : "updated";

  await db.insert(billAuditLogs).values({
    billId: existing.id,
    workspaceId: workspace.id,
    actorType: actor.actorType,
    actorRole: actor.actorRole,
    actorLabel: actor.actorLabel,
    action,
    beforeState: {
      status: existing.status,
      expenseCategory: existing.expenseCategory,
      totalAmountPaise: existing.totalAmountPaise.toString(),
      paymentMethod: existing.paymentMethod,
      paymentReference: existing.paymentReference,
    },
    afterState: {
      status: updated.status,
      expenseCategory: updated.expenseCategory,
      totalAmountPaise: updated.totalAmountPaise.toString(),
      paymentMethod: updated.paymentMethod,
      paymentReference: updated.paymentReference,
      requiresHumanReview: updated.requiresHumanReview,
    },
    summary:
      action === "payment_recorded"
        ? `Marked ${updated.billCode} as PAID (${updated.paymentMethod ?? "OTHER"}, Ref: ${updated.paymentReference ?? "—"}) by ${actor.actorLabel}.`
        : action === "status_changed"
          ? `Transitioned ${updated.billCode} from ${existing.status} to ${updated.status} by ${actor.actorLabel}.`
          : `Updated ${updated.billCode} (${touchedFields.join(", ")}) by ${actor.actorLabel}.`,
  });

  return getBillDetailInWorkspace(workspaceSlug, updated.id);
}

export async function deleteBillInWorkspace(
  workspaceSlug: string,
  idOrCode: string,
  actor: ActorContext,
): Promise<{ deletedBillCode: string }> {
  assertCanDeleteBill(actor);
  const db = getDb();
  const workspace = await ensureDemoWorkspace(workspaceSlug);
  const existing = await findBillByIdOrCode(workspace.id, idOrCode);
  await db.delete(bills).where(eq(bills.id, existing.id));
  return { deletedBillCode: existing.billCode };
}
