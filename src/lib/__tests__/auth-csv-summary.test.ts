import { describe, expect, it } from "vitest";
import type { Bill, Workspace } from "@/db/schema";
import {
  createSessionToken,
  verifyMcpBearerToken,
  verifySessionToken,
} from "@/lib/auth";
import { computeApSummaryFromBills } from "@/lib/bill-service";
import { generateBillsCsv } from "@/lib/csv";
import { checkRateLimit } from "@/lib/rate-limit";

describe("auth, rate limiting, CSV export, and AP summary", () => {
  it("signs, verifies, and rejects tampered or expired session tokens", () => {
    const token = createSessionToken(
      {
        email: "finance.admin@kaveridigital.example",
        name: "Aarav Mehta",
        role: "finance_admin",
        workspaceSlug: "kaveri-digital-studio",
      },
      1000,
    );

    const verified = verifySessionToken(token, 1500);
    expect(verified?.role).toBe("finance_admin");
    expect(verifySessionToken(`${token}tampered`, 1500)).toBeNull();
    expect(verifySessionToken(token, 1000 + 60 * 60 * 24)).toBeNull();
  });

  it("verifies MCP Bearer tokens in constant time", () => {
    const prev = process.env.MCP_BEARER_TOKEN;
    process.env.MCP_BEARER_TOKEN = "test-secret-token-123";
    try {
      expect(verifyMcpBearerToken("Bearer test-secret-token-123")).toBe(true);
      expect(verifyMcpBearerToken("Bearer wrong-token")).toBe(false);
      expect(verifyMcpBearerToken(undefined)).toBe(false);
    } finally {
      process.env.MCP_BEARER_TOKEN = prev;
    }
  });

  it("enforces sliding/fixed window rate limits", () => {
    const bucket = `test_bucket_${Date.now()}`;
    expect(checkRateLimit(bucket, "1.2.3.4", 2, 60_000, 1000).allowed).toBe(true);
    expect(checkRateLimit(bucket, "1.2.3.4", 2, 60_000, 2000).allowed).toBe(true);
    const blocked = checkRateLimit(bucket, "1.2.3.4", 2, 60_000, 3000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("exports bigint-safe CSV with DD/MM/YYYY dates and formula-injection protection", () => {
    const mockBill: Bill = {
      id: "00000000-0000-0000-0000-000000000001",
      billCode: "CL-1001",
      workspaceId: "00000000-0000-0000-0000-000000000099",
      vendorId: null,
      vendorLegalName: "=HYPERLINK(\"http://evil\")",
      vendorGstin: "29AABCM5678K1Z2",
      vendorAddress: "Bengaluru",
      vendorState: "Karnataka",
      recipientGstin: "29AABCK1234F1Z5",
      placeOfSupply: "29-Karnataka",
      transactionContext: "domestic_b2b",
      invoiceNumber: "MC/2026-27/0418",
      invoiceDate: "2026-11-20",
      dueDate: "2026-12-05",
      currency: "INR",
      taxableAmountPaise: 900719925474099312n,
      cgstPaise: 450000n,
      sgstPaise: 450000n,
      igstPaise: 0n,
      cessPaise: 0n,
      totalAmountPaise: 900719925474999312n,
      expenseCategory: "Cloud & IT Infrastructure",
      status: "pending_review",
      requiresHumanReview: false,
      reviewReason: null,
      reviewFlags: [],
      paymentMethod: null,
      paymentReference: null,
      paidAt: null,
      reviewerNotes: null,
      source: "claude_mcp",
      isSyntheticDemo: true,
      createdAt: new Date("2026-11-27T10:00:00Z"),
      updatedAt: new Date("2026-11-27T10:00:00Z"),
    };

    const csv = generateBillsCsv([mockBill]);
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).toContain("20/11/2026");
    expect(csv).toContain("05/12/2026");
    expect(csv).toContain("9007199254740993.12");
  });

  it("groups AP summary cleanly by currency without mixing INR and USD", () => {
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
      createdAt: new Date(),
    };

    const baseBill: Bill = {
      id: "1",
      billCode: "CL-1001",
      workspaceId: workspace.id,
      vendorId: null,
      vendorLegalName: "MeghCloud Infrastructure Services Pvt Ltd",
      vendorGstin: "29AABCM5678K1Z2",
      vendorAddress: null,
      vendorState: "Karnataka",
      recipientGstin: "29AABCK1234F1Z5",
      placeOfSupply: "29-Karnataka",
      transactionContext: "domestic_b2b",
      invoiceNumber: "MC/01",
      invoiceDate: "2026-11-20",
      dueDate: "2026-11-30",
      currency: "INR",
      taxableAmountPaise: 5000000n,
      cgstPaise: 450000n,
      sgstPaise: 450000n,
      igstPaise: 0n,
      cessPaise: 0n,
      totalAmountPaise: 5900000n,
      expenseCategory: "Cloud & IT",
      status: "approved",
      requiresHumanReview: false,
      reviewReason: null,
      reviewFlags: [],
      paymentMethod: null,
      paymentReference: null,
      paidAt: null,
      reviewerNotes: null,
      source: "claude_mcp",
      isSyntheticDemo: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const usdBill: Bill = {
      ...baseBill,
      id: "2",
      billCode: "CL-1002",
      vendorLegalName: "Figma Inc",
      vendorGstin: null,
      invoiceNumber: "FIG-900",
      currency: "USD",
      taxableAmountPaise: 15000n,
      cgstPaise: 0n,
      sgstPaise: 0n,
      totalAmountPaise: 15000n,
      status: "pending_review",
    };

    const summary = computeApSummaryFromBills(
      workspace,
      [usdBill, baseBill],
      "2026-11-27",
    );

    expect(summary.byCurrency.map((c) => c.currency)).toEqual(["INR", "USD"]);
    expect(summary.byCurrency[0].totalOutstandingFormatted).toBe("₹59,000.00");
    expect(summary.byCurrency[0].dueNext7DaysCount).toBe(1);
    expect(summary.byCurrency[1].totalOutstandingFormatted).toBe("$150.00");
  });
});
