import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { describe, expect, it } from "vitest";
import type { Bill, BillAuditLog, BillLineItem, Workspace } from "@/db/schema";
import { verifyMcpBearerToken } from "@/lib/auth";
import {
  computeApSummaryFromBills,
  DuplicateInvoiceError,
  NotFoundError,
  serializeAuditLog,
  serializeBill,
  serializeLineItem,
  type CreateBillServiceInput,
  type ListBillsFilters,
  type UpdateBillServiceInput,
} from "@/lib/bill-service";
import { reconcileAndFlagBillGst } from "@/lib/gst";
import { createClearLedgerMcpHttpHandler } from "@/lib/mcp-server";
import { parseFinancialYearRange, parseMajorToMinor } from "@/lib/money";
import {
  assertCanTransitionStatus,
  assertCanUpdateFields,
  resolveInitialCreateStatus,
  type ActorContext,
} from "@/lib/rbac";

function createInMemoryBillDeps(expectedToken: string) {
  const workspace: Workspace = {
    id: "00000000-0000-0000-0000-000000000099",
    slug: "kaveri-digital-studio",
    name: "Kaveri Digital Studio Pvt Ltd",
    gstin: "29AABCK1234F1Z5",
    stateName: "Karnataka",
    stateCode: "29",
    defaultCurrency: "INR",
    financialYearStartMonth: 4,
    isSyntheticDemo: true,
    createdAt: new Date("2026-11-27T00:00:00Z"),
  };

  let seq = 1001;
  const billsStore: Bill[] = [];
  const itemsStore: BillLineItem[] = [];
  const auditStore: BillAuditLog[] = [];

  async function createBill(
    _workspaceSlug: string,
    actor: ActorContext,
    input: CreateBillServiceInput,
  ) {
    const status = resolveInitialCreateStatus(actor, input.status);
    const currency = (input.currency ?? "INR").toUpperCase();

    const duplicate = billsStore.find(
      (b) =>
        b.vendorLegalName.toLowerCase() === input.vendorLegalName.trim().toLowerCase() &&
        b.invoiceNumber.toLowerCase() === input.invoiceNumber.trim().toLowerCase(),
    );
    if (duplicate) {
      throw new DuplicateInvoiceError(
        `Duplicate invoice detected: ${duplicate.billCode} already exists.`,
      );
    }

    const taxableAmountPaise = parseMajorToMinor(input.taxableAmount, currency);
    const cgstPaise = parseMajorToMinor(input.cgst ?? 0, currency);
    const sgstPaise = parseMajorToMinor(input.sgst ?? 0, currency);
    const igstPaise = parseMajorToMinor(input.igst ?? 0, currency);
    const cessPaise = parseMajorToMinor(input.cess ?? 0, currency);
    const totalAmountPaise = parseMajorToMinor(input.totalAmount, currency);

    const billId = `00000000-0000-0000-0000-${String(seq).padStart(12, "0")}`;
    const billCode = `CL-${seq++}`;

    const lineItems: BillLineItem[] = (input.lineItems ?? []).map((item, idx) => {
      const t = parseMajorToMinor(item.taxableAmount, currency);
      return {
        id: `${billId}-item-${idx}`,
        billId,
        description: item.description,
        hsnSac: item.hsnSac ?? null,
        quantity: String(item.quantity ?? "1"),
        unitPricePaise:
          item.unitPrice !== undefined ? parseMajorToMinor(item.unitPrice, currency) : t,
        taxableAmountPaise: t,
        cgstPaise: parseMajorToMinor(item.cgst ?? 0, currency),
        sgstPaise: parseMajorToMinor(item.sgst ?? 0, currency),
        igstPaise: parseMajorToMinor(item.igst ?? 0, currency),
        cessPaise: parseMajorToMinor(item.cess ?? 0, currency),
        totalAmountPaise: parseMajorToMinor(item.totalAmount, currency),
        sortOrder: idx,
      };
    });

    const gst = reconcileAndFlagBillGst({
      currency,
      vendorGstin: input.vendorGstin?.trim().toUpperCase() || null,
      recipientGstin: input.recipientGstin?.trim().toUpperCase() || workspace.gstin,
      placeOfSupply: input.placeOfSupply?.trim() || null,
      transactionContext: input.transactionContext ?? "unknown",
      dueDate: input.dueDate ?? null,
      taxableAmountPaise,
      cgstPaise,
      sgstPaise,
      igstPaise,
      cessPaise,
      totalAmountPaise,
      lineItems,
    });

    const now = new Date();
    const bill: Bill = {
      id: billId,
      billCode,
      workspaceId: workspace.id,
      vendorId: null,
      vendorLegalName: input.vendorLegalName.trim(),
      vendorGstin: input.vendorGstin?.trim().toUpperCase() || null,
      vendorAddress: input.vendorAddress?.trim() || null,
      vendorState: input.vendorState?.trim() || null,
      recipientGstin: input.recipientGstin?.trim().toUpperCase() || workspace.gstin,
      placeOfSupply: input.placeOfSupply?.trim() || null,
      transactionContext: input.transactionContext ?? "unknown",
      invoiceNumber: input.invoiceNumber.trim(),
      invoiceDate: input.invoiceDate,
      dueDate: input.dueDate ?? null,
      currency,
      taxableAmountPaise,
      cgstPaise,
      sgstPaise,
      igstPaise,
      cessPaise,
      totalAmountPaise,
      expenseCategory: input.expenseCategory.trim(),
      status,
      requiresHumanReview: gst.requiresHumanReview,
      reviewReason: gst.reviewReason,
      reviewFlags: gst.reviewFlags,
      paymentMethod: null,
      paymentReference: null,
      paidAt: null,
      reviewerNotes: input.reviewerNotes?.trim() || null,
      source: input.source,
      isSyntheticDemo: true,
      createdAt: now,
      updatedAt: now,
    };

    billsStore.unshift(bill);
    itemsStore.push(...lineItems);

    const audit: BillAuditLog = {
      id: `audit-${auditStore.length + 1}`,
      billId,
      workspaceId: workspace.id,
      actorType: actor.actorType,
      actorRole: actor.actorRole,
      actorLabel: actor.actorLabel,
      action: gst.requiresHumanReview ? "flagged_for_review" : "created",
      beforeState: null,
      afterState: { billCode, status },
      summary: `Created ${billCode}`,
      createdAt: now,
    };
    auditStore.unshift(audit);

    return {
      bill: serializeBill(bill),
      lineItems: lineItems.map((i) => serializeLineItem(i, currency)),
      auditLogs: [serializeAuditLog(audit)],
    };
  }

  async function listBills(_workspaceSlug: string, filters: ListBillsFilters = {}) {
    const summary = computeApSummaryFromBills(workspace, billsStore);
    let filtered = [...billsStore];
    if (filters.status) filtered = filtered.filter((b) => b.status === filters.status);
    if (filters.vendorQuery) {
      const q = filters.vendorQuery.toLowerCase();
      filtered = filtered.filter((b) => b.vendorLegalName.toLowerCase().includes(q));
    }
    if (filters.financialYear) {
      const range = parseFinancialYearRange(filters.financialYear);
      filtered = filtered.filter(
        (b) => b.invoiceDate >= range.startDate && b.invoiceDate <= range.endDate,
      );
    }
    if (filters.isSyntheticDemo !== undefined) {
      filtered = filtered.filter((b) => b.isSyntheticDemo === filters.isSyntheticDemo);
    }
    if (filters.needsReviewOnly) {
      filtered = filtered.filter((b) => b.requiresHumanReview);
    }
    if (filters.limit) filtered = filtered.slice(0, filters.limit);

    return {
      bills: filtered.map((b) => serializeBill(b)),
      summary,
    };
  }

  async function getBill(_workspaceSlug: string, billIdOrCode: string) {
    const found = billsStore.find(
      (b) =>
        b.id === billIdOrCode ||
        b.billCode.toLowerCase() === billIdOrCode.trim().toLowerCase(),
    );
    if (!found) throw new NotFoundError(`Bill "${billIdOrCode}" not found.`);
    return {
      bill: serializeBill(found),
      lineItems: itemsStore
        .filter((i) => i.billId === found.id)
        .map((i) => serializeLineItem(i, found.currency)),
      auditLogs: auditStore
        .filter((a) => a.billId === found.id)
        .map((a) => serializeAuditLog(a)),
    };
  }

  async function updateBill(
    _workspaceSlug: string,
    billIdOrCode: string,
    actor: ActorContext,
    input: UpdateBillServiceInput,
  ) {
    const existing = billsStore.find(
      (b) =>
        b.id === billIdOrCode ||
        b.billCode.toLowerCase() === billIdOrCode.trim().toLowerCase(),
    );
    if (!existing) throw new NotFoundError(`Bill "${billIdOrCode}" not found.`);

    const touched = Object.entries(input)
      .filter(([, v]) => v !== undefined)
      .map(([k]) => k);

    try {
      assertCanUpdateFields(
        actor,
        existing.status,
        touched.filter((f) => f !== "status"),
      );
      if (input.status !== undefined && input.status !== existing.status) {
        assertCanTransitionStatus(actor, existing.status, input.status, input.paymentReference);
      }
    } catch (err) {
      auditStore.unshift({
        id: `audit-${auditStore.length + 1}`,
        billId: existing.id,
        workspaceId: workspace.id,
        actorType: actor.actorType,
        actorRole: actor.actorRole,
        actorLabel: actor.actorLabel,
        action: "unauthorized_attempt",
        beforeState: { status: existing.status },
        afterState: { attemptedFields: touched },
        summary: `Blocked unauthorized update by ${actor.actorLabel}`,
        createdAt: new Date(),
      });
      throw err;
    }

    if (input.expenseCategory !== undefined) existing.expenseCategory = input.expenseCategory;
    if (input.dueDate !== undefined) existing.dueDate = input.dueDate;
    if (input.placeOfSupply !== undefined) existing.placeOfSupply = input.placeOfSupply;
    if (input.transactionContext !== undefined) {
      existing.transactionContext = input.transactionContext;
    }
    if (input.vendorAddress !== undefined) existing.vendorAddress = input.vendorAddress;
    if (input.vendorState !== undefined) existing.vendorState = input.vendorState;
    if (input.reviewerNotes !== undefined) existing.reviewerNotes = input.reviewerNotes;
    existing.updatedAt = new Date();

    auditStore.unshift({
      id: `audit-${auditStore.length + 1}`,
      billId: existing.id,
      workspaceId: workspace.id,
      actorType: actor.actorType,
      actorRole: actor.actorRole,
      actorLabel: actor.actorLabel,
      action: "updated",
      beforeState: null,
      afterState: { updatedFields: touched },
      summary: `Updated ${existing.billCode} (${touched.join(", ")})`,
      createdAt: new Date(),
    });

    return getBill("kaveri-digital-studio", existing.id);
  }

  return {
    createBill,
    listBills,
    getBill,
    updateBill,
    verifyToken: (token?: string) => {
      const prev = process.env.MCP_BEARER_TOKEN;
      process.env.MCP_BEARER_TOKEN = expectedToken;
      try {
        return verifyMcpBearerToken(token);
      } finally {
        process.env.MCP_BEARER_TOKEN = prev;
      }
    },
    rateLimitMaxPerMinute: 100,
  };
}

function createHandlerFetch(handler: (request: Request) => Promise<Response>) {
  return async (input: string | URL, init?: RequestInit): Promise<Response> => {
    const req = new Request(input, init);
    return handler(req);
  };
}

describe("ClearLedger Remote MCP v2 Server (/api/mcp)", () => {
  const TOKEN = "clearledger-test-bearer-token-9f8e7d6c";
  const MCP_URL = new URL("https://clearledger.example/api/mcp");

  it("rejects unauthenticated and invalid Bearer requests with 401", async () => {
    const handler = createClearLedgerMcpHttpHandler(createInMemoryBillDeps(TOKEN));

    const missingRes = await handler(
      new Request(MCP_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }),
      }),
    );
    expect(missingRes.status).toBe(401);

    const wrongRes = await handler(
      new Request(MCP_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer invalid-token",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }),
      }),
    );
    expect(wrongRes.status).toBe(401);
  });

  it("completes full StreamableHTTPClientTransport handshake, tool discovery, CRUD, and RBAC enforcement", async () => {
    const handler = createClearLedgerMcpHttpHandler(createInMemoryBillDeps(TOKEN));

    const client = new Client({
      name: "independent-mcp-v2-test-client",
      version: "1.0.0",
    });

    const transport = new StreamableHTTPClientTransport(MCP_URL, {
      fetch: createHandlerFetch(handler),
      authProvider: {
        token: async () => TOKEN,
      },
    });

    await client.connect(transport);

    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name).sort();
    expect(names).toEqual([
      "create_bill",
      "get_ap_summary",
      "get_bill",
      "list_bills",
      "update_bill",
    ]);

    // 1. Create synthetic Indian invoice via MCP
    const createRes = await client.callTool({
      name: "create_bill",
      arguments: {
        vendorLegalName: "MeghCloud Infrastructure Services Pvt Ltd",
        vendorGstin: "29AABCM5678K1Z2",
        vendorState: "Karnataka",
        recipientGstin: "29AABCK1234F1Z5",
        placeOfSupply: "29-Karnataka",
        transactionContext: "domestic_b2b",
        invoiceNumber: "MC/2026-27/0418",
        invoiceDate: "2026-11-20",
        dueDate: "2026-12-05",
        currency: "INR",
        taxableAmount: "50000.00",
        cgst: "4500.00",
        sgst: "4500.00",
        igst: "0",
        cess: "0",
        totalAmount: "59000.00",
        expenseCategory: "Cloud & IT Infrastructure",
        lineItems: [
          {
            description: "Managed Kubernetes & Storage",
            hsnSac: "998315",
            taxableAmount: "35000.00",
            cgst: "3150.00",
            sgst: "3150.00",
            totalAmount: "41300.00",
          },
          {
            description: "CDN Bandwidth & Support",
            hsnSac: "998316",
            taxableAmount: "15000.00",
            cgst: "1350.00",
            sgst: "1350.00",
            totalAmount: "17700.00",
          },
        ],
      },
    });
    expect(createRes.isError).not.toBe(true);
    const createdJson = JSON.parse(
      (createRes.content[0] as { type: "text"; text: string }).text,
    );
    expect(createdJson.billCode).toBe("CL-1001");
    expect(createdJson.status).toBe("pending_review");
    expect(createdJson.totalAmountFormatted).toBe("₹59,000.00");
    expect(createdJson.requiresHumanReview).toBe(false);

    // 2. Duplicate vendor + invoiceNumber rejected cleanly
    const dupRes = await client.callTool({
      name: "create_bill",
      arguments: {
        vendorLegalName: "MeghCloud Infrastructure Services Pvt Ltd",
        invoiceNumber: "MC/2026-27/0418",
        invoiceDate: "2026-11-20",
        taxableAmount: "50000.00",
        totalAmount: "59000.00",
        expenseCategory: "Cloud & IT Infrastructure",
      },
    });
    expect(dupRes.isError).toBe(true);

    // 3. Reject creating directly as 'approved' via MCP
    const badStatusCreate = await client.callTool({
      name: "create_bill",
      arguments: {
        vendorLegalName: "Test Vendor",
        invoiceNumber: "INV-99",
        invoiceDate: "2026-11-20",
        taxableAmount: "1000",
        totalAmount: "1000",
        expenseCategory: "Operations",
        status: "approved",
      },
    });
    expect(badStatusCreate.isError).toBe(true);

    // 4. List bills filtered by FY 2026-27 and vendorQuery
    const listRes = await client.callTool({
      name: "list_bills",
      arguments: {
        vendorQuery: "MeghCloud",
        financialYear: "FY 2026-27",
        isSyntheticDemo: true,
      },
    });
    const listJson = JSON.parse(
      (listRes.content[0] as { type: "text"; text: string }).text,
    );
    expect(listJson.count).toBe(1);
    expect(listJson.bills[0].billCode).toBe("CL-1001");

    // 5. Permitted metadata update via MCP succeeds
    const validUpdate = await client.callTool({
      name: "update_bill",
      arguments: {
        billIdOrCode: "CL-1001",
        reviewerNotes: "Invoice lines extracted cleanly by Claude MCP.",
      },
    });
    expect(validUpdate.isError).not.toBe(true);

    // 6. Unauthorized status/payment/amount mutation via MCP is blocked AND logged
    const forbiddenUpdate = await client.callTool({
      name: "update_bill",
      arguments: {
        billIdOrCode: "CL-1001",
        status: "paid",
        paymentReference: "HDFCN99999",
      },
    });
    expect(forbiddenUpdate.isError).toBe(true);

    const detailRes = await client.callTool({
      name: "get_bill",
      arguments: { billIdOrCode: "CL-1001" },
    });
    const detailJson = JSON.parse(
      (detailRes.content[0] as { type: "text"; text: string }).text,
    );
    expect(
      detailJson.auditLogs.some(
        (log: { action: string }) => log.action === "unauthorized_attempt",
      ),
    ).toBe(true);

    // 7. AP Summary returns INR bucket
    const summaryRes = await client.callTool({
      name: "get_ap_summary",
      arguments: { currency: "INR" },
    });
    const summaryJson = JSON.parse(
      (summaryRes.content[0] as { type: "text"; text: string }).text,
    );
    expect(summaryJson.byCurrency[0].totalOutstandingFormatted).toBe("₹59,000.00");

    await client.close();
  });

  it("enforces rate limiting on /api/mcp with 429 Retry-After", async () => {
    const limitedHandler = createClearLedgerMcpHttpHandler({
      ...createInMemoryBillDeps(TOKEN),
      rateLimitMaxPerMinute: 1,
    });
    const req1 = new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: { "x-forwarded-for": "203.0.113.55" },
    });
    const req2 = new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: { "x-forwarded-for": "203.0.113.55" },
    });

    const first = await limitedHandler(req1);
    expect(first.status).toBe(401);
    const second = await limitedHandler(req2);
    expect(second.status).toBe(429);
    expect(second.headers.get("Retry-After")).toBeTruthy();
  });
});
