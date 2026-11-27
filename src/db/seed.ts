import fs from "node:fs";
import path from "node:path";
import { and, eq, sql } from "drizzle-orm";

const envLocalPath = path.resolve(process.cwd(), ".env.local");
if (!process.env.DATABASE_URL && fs.existsSync(envLocalPath)) {
  process.loadEnvFile(envLocalPath);
}
import { getDb } from "@/db";
import {
  billAuditLogs,
  billLineItems,
  bills,
  vendors,
  type BillSource,
  type BillStatus,
  type PaymentMethod,
  type TransactionContext,
} from "@/db/schema";
import { ensureDemoWorkspace } from "@/lib/bill-service";
import { reconcileAndFlagBillGst } from "@/lib/gst";
import { formatCurrency, parseMajorToMinor } from "@/lib/money";

interface SeedLineItem {
  description: string;
  hsnSac: string | null;
  quantity: string;
  taxableAmount: string;
  cgst: string;
  sgst: string;
  igst: string;
  cess: string;
  totalAmount: string;
}

interface SeedBillDef {
  billCode: string;
  vendorLegalName: string;
  vendorGstin: string | null;
  vendorAddress: string;
  vendorState: string;
  placeOfSupply: string | null;
  transactionContext: TransactionContext;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string | null;
  currency: string;
  taxableAmount: string;
  cgst: string;
  sgst: string;
  igst: string;
  cess: string;
  totalAmount: string;
  expenseCategory: string;
  status: BillStatus;
  paymentMethod: PaymentMethod | null;
  paymentReference: string | null;
  paidAt: Date | null;
  reviewerNotes: string | null;
  source: BillSource;
  lineItems: SeedLineItem[];
  auditSummary: string;
}

const SYNTHETIC_SEED_BILLS: SeedBillDef[] = [
  {
    billCode: "CL-1001",
    vendorLegalName: "Aravalli Cloud Hosting LLP",
    vendorGstin: "29AABCA1111D1Z8",
    vendorAddress: "HSR Layout Sector 2, Bengaluru, Karnataka 560102",
    vendorState: "Karnataka",
    placeOfSupply: "29-Karnataka",
    transactionContext: "domestic_b2b",
    invoiceNumber: "ACH/2026-27/0192",
    invoiceDate: "2026-11-02",
    dueDate: "2026-11-17",
    currency: "INR",
    taxableAmount: "25000.00",
    cgst: "2250.00",
    sgst: "2250.00",
    igst: "0.00",
    cess: "0.00",
    totalAmount: "29500.00",
    expenseCategory: "Cloud & IT Infrastructure",
    status: "paid",
    paymentMethod: "NEFT",
    paymentReference: "HDFCN26318810234",
    paidAt: new Date("2026-11-15T11:30:00+05:30"),
    reviewerNotes: "Production VPS & PostgreSQL backup cluster settled via NEFT.",
    source: "seed",
    lineItems: [
      {
        description: "Dedicated Production Compute Nodes (Nov 2026)",
        hsnSac: "998315",
        quantity: "1",
        taxableAmount: "25000.00",
        cgst: "2250.00",
        sgst: "2250.00",
        igst: "0.00",
        cess: "0.00",
        totalAmount: "29500.00",
      },
    ],
    auditSummary: "Seeded synthetic paid invoice CL-1001 (NEFT Ref: HDFCN26318810234).",
  },
  {
    billCode: "CL-1002",
    vendorLegalName: "Narmada Design & Print Studio",
    vendorGstin: "27AABCN2222E1Z4",
    vendorAddress: "Lower Parel West, Mumbai, Maharashtra 400013",
    vendorState: "Maharashtra",
    placeOfSupply: "29-Karnataka",
    transactionContext: "domestic_b2b",
    invoiceNumber: "NDPS/26-27/084",
    invoiceDate: "2026-11-16",
    dueDate: "2026-12-01",
    currency: "INR",
    taxableAmount: "40000.00",
    cgst: "0.00",
    sgst: "0.00",
    igst: "7200.00",
    cess: "0.00",
    totalAmount: "47200.00",
    expenseCategory: "Marketing & Brand Collateral",
    status: "approved",
    paymentMethod: null,
    paymentReference: null,
    paidAt: null,
    reviewerNotes: "Approved by AP Reviewer; ready for Finance Admin payout.",
    source: "seed",
    lineItems: [
      {
        description: "Product Launch Brochures & Standee Design",
        hsnSac: "998391",
        quantity: "1",
        taxableAmount: "40000.00",
        cgst: "0.00",
        sgst: "0.00",
        igst: "7200.00",
        cess: "0.00",
        totalAmount: "47200.00",
      },
    ],
    auditSummary: "Seeded synthetic approved inter-state IGST invoice CL-1002.",
  },
  {
    billCode: "CL-1003",
    vendorLegalName: "Dakshin Legal & Compliance Advisors",
    vendorGstin: "29AABCD3333F1Z1",
    vendorAddress: "Indiranagar 100 Feet Road, Bengaluru, Karnataka 560038",
    vendorState: "Karnataka",
    placeOfSupply: "29-Karnataka",
    transactionContext: "domestic_b2b",
    invoiceNumber: "DLCA/2026/311",
    invoiceDate: "2026-10-25",
    dueDate: "2026-11-10",
    currency: "INR",
    taxableAmount: "18000.00",
    cgst: "1620.00",
    sgst: "1620.00",
    igst: "0.00",
    cess: "0.00",
    totalAmount: "21240.00",
    expenseCategory: "Legal & Professional Fees",
    status: "pending_review",
    paymentMethod: null,
    paymentReference: null,
    paidAt: null,
    reviewerNotes: "Quarterly ROC & secretarial retainer — pending partner sign-off.",
    source: "seed",
    lineItems: [
      {
        description: "Quarterly Corporate Secretarial Retainer",
        hsnSac: "998211",
        quantity: "1",
        taxableAmount: "18000.00",
        cgst: "1620.00",
        sgst: "1620.00",
        igst: "0.00",
        cess: "0.00",
        totalAmount: "21240.00",
      },
    ],
    auditSummary: "Seeded synthetic overdue pending_review invoice CL-1003.",
  },
  {
    billCode: "CL-1004",
    vendorLegalName: "Vindhya Logistics & Courier Pvt Ltd",
    vendorGstin: "29AABCV4444G1Z9",
    vendorAddress: "Peenya Industrial Area, Bengaluru, Karnataka 560058",
    vendorState: "Karnataka",
    placeOfSupply: "29-Karnataka",
    transactionContext: "domestic_b2b",
    invoiceNumber: "VLC/26-27/1104",
    invoiceDate: "2026-11-22",
    dueDate: null,
    currency: "INR",
    taxableAmount: "12000.00",
    cgst: "1080.00",
    sgst: "1080.00",
    igst: "0.00",
    cess: "0.00",
    totalAmount: "14500.00",
    expenseCategory: "Logistics & Courier",
    status: "pending_review",
    paymentMethod: null,
    paymentReference: null,
    paidAt: null,
    reviewerNotes: "Check ₹340.00 surcharge vs taxable line total before approving.",
    source: "seed",
    lineItems: [
      {
        description: "Regional Hardware Dispatch & Handling",
        hsnSac: "996812",
        quantity: "1",
        taxableAmount: "12000.00",
        cgst: "1080.00",
        sgst: "1080.00",
        igst: "0.00",
        cess: "0.00",
        totalAmount: "14160.00",
      },
    ],
    auditSummary:
      "Seeded synthetic invoice CL-1004 intentionally containing arithmetic variance & missing due date for human review demo.",
  },
  {
    billCode: "CL-1005",
    vendorLegalName: "Satpura Office Supplies",
    vendorGstin: null,
    vendorAddress: "Jayanagar 4th Block, Bengaluru, Karnataka 560011",
    vendorState: "Karnataka",
    placeOfSupply: "29-Karnataka",
    transactionContext: "unregistered_vendor",
    invoiceNumber: "SOS/2026/057",
    invoiceDate: "2026-11-24",
    dueDate: "2026-12-09",
    currency: "INR",
    taxableAmount: "4500.00",
    cgst: "0.00",
    sgst: "0.00",
    igst: "0.00",
    cess: "0.00",
    totalAmount: "4500.00",
    expenseCategory: "Office & Admin",
    status: "draft",
    paymentMethod: null,
    paymentReference: null,
    paidAt: null,
    reviewerNotes: "Unregistered local stationery bill — awaiting physical receipt copy.",
    source: "seed",
    lineItems: [
      {
        description: "Printer Paper & Stationery Pack",
        hsnSac: "4820",
        quantity: "10",
        taxableAmount: "4500.00",
        cgst: "0.00",
        sgst: "0.00",
        igst: "0.00",
        cess: "0.00",
        totalAmount: "4500.00",
      },
    ],
    auditSummary: "Seeded synthetic draft bill CL-1005 (unregistered vendor).",
  },
  {
    billCode: "CL-1006",
    vendorLegalName: "Deccan Event Rentals",
    vendorGstin: "29AABCD5555H1Z3",
    vendorAddress: "Koramangala 5th Block, Bengaluru, Karnataka 560095",
    vendorState: "Karnataka",
    placeOfSupply: "29-Karnataka",
    transactionContext: "domestic_b2b",
    invoiceNumber: "DER/2026/221",
    invoiceDate: "2026-11-12",
    dueDate: "2026-11-26",
    currency: "INR",
    taxableAmount: "15000.00",
    cgst: "1350.00",
    sgst: "1350.00",
    igst: "0.00",
    cess: "0.00",
    totalAmount: "17700.00",
    expenseCategory: "Events & Travel",
    status: "rejected",
    paymentMethod: null,
    paymentReference: null,
    paidAt: null,
    reviewerNotes: "Rejected: studio lighting booking was cancelled prior to event.",
    source: "seed",
    lineItems: [
      {
        description: "Studio Lighting & AV Rig Rental (Cancelled)",
        hsnSac: "997329",
        quantity: "1",
        taxableAmount: "15000.00",
        cgst: "1350.00",
        sgst: "1350.00",
        igst: "0.00",
        cess: "0.00",
        totalAmount: "17700.00",
      },
    ],
    auditSummary: "Seeded synthetic rejected bill CL-1006.",
  },
  {
    billCode: "CL-1007",
    vendorLegalName: "ApexDev Cloud Tools Inc",
    vendorGstin: null,
    vendorAddress: "San Francisco, CA, USA (Synthetic Overseas Vendor)",
    vendorState: "Overseas",
    placeOfSupply: "29-Karnataka",
    transactionContext: "import_of_services",
    invoiceNumber: "APEX-2026-8841",
    invoiceDate: "2026-11-19",
    dueDate: "2026-12-03",
    currency: "USD",
    taxableAmount: "120.00",
    cgst: "0.00",
    sgst: "0.00",
    igst: "0.00",
    cess: "0.00",
    totalAmount: "120.00",
    expenseCategory: "Software & SaaS Subscriptions",
    status: "pending_review",
    paymentMethod: null,
    paymentReference: null,
    paidAt: null,
    reviewerNotes: "Foreign currency SaaS subscription tracked separately from INR totals.",
    source: "seed",
    lineItems: [
      {
        description: "Team CI/CD Seat Licenses (Annual Proration)",
        hsnSac: "998314",
        quantity: "4",
        taxableAmount: "120.00",
        cgst: "0.00",
        sgst: "0.00",
        igst: "0.00",
        cess: "0.00",
        totalAmount: "120.00",
      },
    ],
    auditSummary: "Seeded synthetic USD SaaS bill CL-1007 for multi-currency isolation.",
  },
];

async function runSeed() {
  const db = getDb();
  const workspace = await ensureDemoWorkspace("kaveri-digital-studio");
  let insertedCount = 0;
  let skippedCount = 0;

  for (const def of SYNTHETIC_SEED_BILLS) {
    const existing = await db
      .select({ id: bills.id, billCode: bills.billCode })
      .from(bills)
      .where(
        and(
          eq(bills.workspaceId, workspace.id),
          sql`(lower(${bills.billCode}) = lower(${def.billCode}) OR (lower(${bills.vendorLegalName}) = lower(${def.vendorLegalName}) AND lower(${bills.invoiceNumber}) = lower(${def.invoiceNumber})))`,
        ),
      )
      .limit(1);

    if (existing[0]) {
      skippedCount += 1;
      continue;
    }

    let vendorId: string | null = null;
    const existingVendor = await db
      .select()
      .from(vendors)
      .where(
        and(
          eq(vendors.workspaceId, workspace.id),
          sql`lower(${vendors.legalName}) = lower(${def.vendorLegalName})`,
        ),
      )
      .limit(1);

    if (existingVendor[0]) {
      vendorId = existingVendor[0].id;
    } else {
      const stateCode =
        def.vendorGstin && /^[0-9]{2}/.test(def.vendorGstin)
          ? def.vendorGstin.slice(0, 2)
          : null;
      const [createdVendor] = await db
        .insert(vendors)
        .values({
          workspaceId: workspace.id,
          legalName: def.vendorLegalName,
          gstin: def.vendorGstin,
          address: def.vendorAddress,
          stateName: def.vendorState,
          stateCode,
          defaultCategory: def.expenseCategory,
          isSyntheticDemo: true,
        })
        .returning();
      vendorId = createdVendor?.id ?? null;
    }

    const taxablePaise = parseMajorToMinor(def.taxableAmount, def.currency);
    const cgstPaise = parseMajorToMinor(def.cgst, def.currency);
    const sgstPaise = parseMajorToMinor(def.sgst, def.currency);
    const igstPaise = parseMajorToMinor(def.igst, def.currency);
    const cessPaise = parseMajorToMinor(def.cess, def.currency);
    const totalPaise = parseMajorToMinor(def.totalAmount, def.currency);

    const parsedItems = def.lineItems.map((li, idx) => ({
      description: li.description,
      hsnSac: li.hsnSac,
      quantity: li.quantity,
      unitPricePaise: parseMajorToMinor(li.taxableAmount, def.currency),
      taxableAmountPaise: parseMajorToMinor(li.taxableAmount, def.currency),
      cgstPaise: parseMajorToMinor(li.cgst, def.currency),
      sgstPaise: parseMajorToMinor(li.sgst, def.currency),
      igstPaise: parseMajorToMinor(li.igst, def.currency),
      cessPaise: parseMajorToMinor(li.cess, def.currency),
      totalAmountPaise: parseMajorToMinor(li.totalAmount, def.currency),
      sortOrder: idx,
    }));

    const gstCheck = reconcileAndFlagBillGst({
      currency: def.currency,
      vendorGstin: def.vendorGstin,
      recipientGstin: workspace.gstin,
      placeOfSupply: def.placeOfSupply,
      transactionContext: def.transactionContext,
      dueDate: def.dueDate,
      taxableAmountPaise: taxablePaise,
      cgstPaise,
      sgstPaise,
      igstPaise,
      cessPaise,
      totalAmountPaise: totalPaise,
      lineItems: parsedItems,
    });

    const [createdBill] = await db
      .insert(bills)
      .values({
        billCode: def.billCode,
        workspaceId: workspace.id,
        vendorId,
        vendorLegalName: def.vendorLegalName,
        vendorGstin: def.vendorGstin,
        vendorAddress: def.vendorAddress,
        vendorState: def.vendorState,
        recipientGstin: workspace.gstin,
        placeOfSupply: def.placeOfSupply,
        transactionContext: def.transactionContext,
        invoiceNumber: def.invoiceNumber,
        invoiceDate: def.invoiceDate,
        dueDate: def.dueDate,
        currency: def.currency,
        taxableAmountPaise: taxablePaise,
        cgstPaise,
        sgstPaise,
        igstPaise,
        cessPaise,
        totalAmountPaise: totalPaise,
        expenseCategory: def.expenseCategory,
        status: def.status,
        requiresHumanReview: gstCheck.requiresHumanReview,
        reviewReason: gstCheck.reviewReason,
        reviewFlags: gstCheck.reviewFlags,
        paymentMethod: def.paymentMethod,
        paymentReference: def.paymentReference,
        paidAt: def.paidAt,
        reviewerNotes: def.reviewerNotes,
        source: def.source,
        isSyntheticDemo: true,
      })
      .returning();

    if (parsedItems.length > 0) {
      await db.insert(billLineItems).values(
        parsedItems.map((item) => ({
          billId: createdBill.id,
          ...item,
        })),
      );
    }

    await db.insert(billAuditLogs).values({
      billId: createdBill.id,
      workspaceId: workspace.id,
      actorType: "system",
      actorRole: "system",
      actorLabel: "Synthetic Seed Script",
      action: gstCheck.requiresHumanReview ? "flagged_for_review" : "created",
      beforeState: null,
      afterState: {
        billCode: createdBill.billCode,
        status: createdBill.status,
        totalAmount: formatCurrency(createdBill.totalAmountPaise, createdBill.currency),
      },
      summary: def.auditSummary,
    });

    insertedCount += 1;
  }

  console.log(
    `[ClearLedger Seed] Workspace "${workspace.name}" ready. Inserted: ${insertedCount}, Already present (skipped): ${skippedCount}.`,
  );
}

runSeed().catch((err) => {
  console.error("[ClearLedger Seed Error]", err);
  process.exit(1);
});
