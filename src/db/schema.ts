import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const TRANSACTION_CONTEXTS = [
  "domestic_b2b",
  "rcm_applicable",
  "import_of_services",
  "exempt_or_nil",
  "composition_vendor",
  "unregistered_vendor",
  "unknown",
] as const;

export type TransactionContext = (typeof TRANSACTION_CONTEXTS)[number];

export const BILL_STATUSES = [
  "draft",
  "pending_review",
  "approved",
  "rejected",
  "paid",
] as const;

export type BillStatus = (typeof BILL_STATUSES)[number];

export const PAYMENT_METHODS = ["UPI", "NEFT", "RTGS", "IMPS", "OTHER"] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const BILL_SOURCES = ["claude_mcp", "manual", "seed"] as const;

export type BillSource = (typeof BILL_SOURCES)[number];

export const ACTOR_TYPES = ["claude_mcp", "human", "system"] as const;

export type ActorType = (typeof ACTOR_TYPES)[number];

export const ACTOR_ROLES = [
  "claude_mcp",
  "reviewer",
  "finance_admin",
  "system",
] as const;

export type ActorRole = (typeof ACTOR_ROLES)[number];

export const workspaces = pgTable("workspaces", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: varchar("slug", { length: 64 }).notNull().unique(),
  name: text("name").notNull(),
  gstin: varchar("gstin", { length: 15 }),
  stateName: text("state_name").notNull(),
  stateCode: varchar("state_code", { length: 2 }).notNull(),
  defaultCurrency: varchar("default_currency", { length: 3 }).notNull().default("INR"),
  financialYearStartMonth: integer("financial_year_start_month").notNull().default(4),
  isSyntheticDemo: boolean("is_synthetic_demo").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const vendors = pgTable(
  "vendors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    legalName: text("legal_name").notNull(),
    gstin: varchar("gstin", { length: 15 }),
    address: text("address"),
    stateName: text("state_name"),
    stateCode: varchar("state_code", { length: 2 }),
    defaultCategory: text("default_category"),
    isSyntheticDemo: boolean("is_synthetic_demo").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("vendors_workspace_legal_name_idx").on(
      table.workspaceId,
      sql`lower(${table.legalName})`,
    ),
  ],
);

export const bills = pgTable(
  "bills",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    billCode: varchar("bill_code", { length: 32 }).notNull().unique(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    vendorId: uuid("vendor_id").references(() => vendors.id, {
      onDelete: "set null",
    }),
    vendorLegalName: text("vendor_legal_name").notNull(),
    vendorGstin: varchar("vendor_gstin", { length: 15 }),
    vendorAddress: text("vendor_address"),
    vendorState: text("vendor_state"),
    recipientGstin: varchar("recipient_gstin", { length: 15 }),
    placeOfSupply: text("place_of_supply"),
    transactionContext: varchar("transaction_context", { length: 32 })
      .$type<TransactionContext>()
      .notNull()
      .default("unknown"),
    invoiceNumber: text("invoice_number").notNull(),
    invoiceDate: date("invoice_date").notNull(),
    dueDate: date("due_date"),
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),
    taxableAmountPaise: bigint("taxable_amount_paise", { mode: "bigint" }).notNull(),
    cgstPaise: bigint("cgst_paise", { mode: "bigint" }).notNull().default(sql`0`),
    sgstPaise: bigint("sgst_paise", { mode: "bigint" }).notNull().default(sql`0`),
    igstPaise: bigint("igst_paise", { mode: "bigint" }).notNull().default(sql`0`),
    cessPaise: bigint("cess_paise", { mode: "bigint" }).notNull().default(sql`0`),
    totalAmountPaise: bigint("total_amount_paise", { mode: "bigint" }).notNull(),
    expenseCategory: text("expense_category").notNull(),
    status: varchar("status", { length: 24 })
      .$type<BillStatus>()
      .notNull()
      .default("pending_review"),
    requiresHumanReview: boolean("requires_human_review").notNull().default(false),
    reviewReason: text("review_reason"),
    reviewFlags: jsonb("review_flags").$type<string[]>().notNull().default([]),
    paymentMethod: varchar("payment_method", { length: 16 }).$type<PaymentMethod>(),
    paymentReference: text("payment_reference"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    reviewerNotes: text("reviewer_notes"),
    source: varchar("source", { length: 24 })
      .$type<BillSource>()
      .notNull()
      .default("manual"),
    isSyntheticDemo: boolean("is_synthetic_demo").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("bills_workspace_vendor_invoice_idx").on(
      table.workspaceId,
      sql`lower(${table.vendorLegalName})`,
      sql`lower(${table.invoiceNumber})`,
    ),
    index("bills_workspace_status_idx").on(table.workspaceId, table.status),
    index("bills_workspace_due_date_idx").on(table.workspaceId, table.dueDate),
  ],
);

export const billLineItems = pgTable(
  "bill_line_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    billId: uuid("bill_id")
      .notNull()
      .references(() => bills.id, { onDelete: "cascade" }),
    description: text("description").notNull(),
    hsnSac: varchar("hsn_sac", { length: 16 }),
    quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull().default("1"),
    unitPricePaise: bigint("unit_price_paise", { mode: "bigint" }).notNull(),
    taxableAmountPaise: bigint("taxable_amount_paise", { mode: "bigint" }).notNull(),
    cgstPaise: bigint("cgst_paise", { mode: "bigint" }).notNull().default(sql`0`),
    sgstPaise: bigint("sgst_paise", { mode: "bigint" }).notNull().default(sql`0`),
    igstPaise: bigint("igst_paise", { mode: "bigint" }).notNull().default(sql`0`),
    cessPaise: bigint("cess_paise", { mode: "bigint" }).notNull().default(sql`0`),
    totalAmountPaise: bigint("total_amount_paise", { mode: "bigint" }).notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [index("bill_line_items_bill_id_idx").on(table.billId)],
);

export const billAuditLogs = pgTable(
  "bill_audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    billId: uuid("bill_id")
      .notNull()
      .references(() => bills.id, { onDelete: "cascade" }),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    actorType: varchar("actor_type", { length: 24 }).$type<ActorType>().notNull(),
    actorRole: varchar("actor_role", { length: 32 }).$type<ActorRole>().notNull(),
    actorLabel: text("actor_label").notNull(),
    action: varchar("action", { length: 48 }).notNull(),
    beforeState: jsonb("before_state").$type<Record<string, unknown> | null>(),
    afterState: jsonb("after_state").$type<Record<string, unknown> | null>(),
    summary: text("summary").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("bill_audit_logs_bill_id_idx").on(table.billId, table.createdAt),
    index("bill_audit_logs_workspace_idx").on(table.workspaceId, table.createdAt),
  ],
);

export type Workspace = typeof workspaces.$inferSelect;
export type Vendor = typeof vendors.$inferSelect;
export type Bill = typeof bills.$inferSelect;
export type NewBill = typeof bills.$inferInsert;
export type BillLineItem = typeof billLineItems.$inferSelect;
export type NewBillLineItem = typeof billLineItems.$inferInsert;
export type BillAuditLog = typeof billAuditLogs.$inferSelect;
export type NewBillAuditLog = typeof billAuditLogs.$inferInsert;
