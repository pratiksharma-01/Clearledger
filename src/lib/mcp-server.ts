import type { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { z } from "zod";
import { BILL_STATUSES, TRANSACTION_CONTEXTS } from "@/db/schema";
import { verifyMcpBearerToken } from "@/lib/auth";
import {
  createBillRecord,
  DuplicateInvoiceError,
  getBillDetailInWorkspace,
  listBillsInWorkspace,
  NotFoundError,
  updateBillInWorkspace,
} from "@/lib/bill-service";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import {
  InvalidTransitionError,
  PermissionDeniedError,
  type ActorContext,
} from "@/lib/rbac";
import { createBillInputSchema } from "@/lib/validation";

export const DEMO_WORKSPACE_SLUG = "kaveri-digital-studio";

export const CLAUDE_MCP_ACTOR: ActorContext = {
  actorType: "claude_mcp",
  actorRole: "claude_mcp",
  actorLabel: "Claude Remote MCP Connector",
};

export interface ClearLedgerMcpDeps {
  createBill: typeof createBillRecord;
  listBills: typeof listBillsInWorkspace;
  getBill: typeof getBillDetailInWorkspace;
  updateBill: typeof updateBillInWorkspace;
  verifyToken: (token?: string) => boolean;
  rateLimitMaxPerMinute?: number;
}

const DEFAULT_DEPS: ClearLedgerMcpDeps = {
  createBill: createBillRecord,
  listBills: listBillsInWorkspace,
  getBill: getBillDetailInWorkspace,
  updateBill: updateBillInWorkspace,
  verifyToken: (token) => verifyMcpBearerToken(token),
  rateLimitMaxPerMinute: 60,
};

function toolErrorResponse(error: unknown) {
  if (
    error instanceof PermissionDeniedError ||
    error instanceof InvalidTransitionError ||
    error instanceof DuplicateInvoiceError ||
    error instanceof NotFoundError
  ) {
    return {
      isError: true as const,
      content: [{ type: "text" as const, text: error.message }],
    };
  }
  if (error instanceof Error) {
    return {
      isError: true as const,
      content: [{ type: "text" as const, text: `Operation failed: ${error.message}` }],
    };
  }
  return {
    isError: true as const,
    content: [{ type: "text" as const, text: "Unexpected error executing MCP tool." }],
  };
}

function registerClearLedgerTools(server: McpServer, deps: ClearLedgerMcpDeps) {
  server.registerTool(
    "create_bill",
    {
      title: "Create Vendor Bill",
      description:
        "Create a new vendor bill in ClearLedger (India-first Accounts Payable hub). Bills created via MCP start in 'draft' or 'pending_review' for human verification. Runs deterministic GST arithmetic reconciliation and flags discrepancies for human review without inferring tax legality.",
      inputSchema: createBillInputSchema,
    },
    async (args) => {
      try {
        const result = await deps.createBill(DEMO_WORKSPACE_SLUG, CLAUDE_MCP_ACTOR, {
          ...args,
          source: "claude_mcp",
        });

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  message: `Created vendor bill ${result.bill.billCode} for ${result.bill.vendorLegalName} (${result.bill.totalAmountFormatted}).`,
                  billId: result.bill.id,
                  billCode: result.bill.billCode,
                  status: result.bill.status,
                  currency: result.bill.currency,
                  totalAmountPaise: result.bill.totalAmountPaise,
                  totalAmountFormatted: result.bill.totalAmountFormatted,
                  invoiceDateIN: result.bill.invoiceDateIN,
                  dueDateIN: result.bill.dueDateIN,
                  requiresHumanReview: result.bill.requiresHumanReview,
                  reviewFlags: result.bill.reviewFlags,
                  bill: result.bill,
                  lineItemsCount: result.lineItems.length,
                },
                null,
                2,
              ),
            },
          ],
        };
      } catch (error) {
        return toolErrorResponse(error);
      }
    },
  );

  server.registerTool(
    "list_bills",
    {
      title: "List Vendor Bills",
      description:
        "List vendor bills in ClearLedger filtered by status, vendor name, search query, Indian Financial Year (e.g. 'FY 2026-27'), demo flag, review flag, or overdue state. Returns bigint-safe paise strings and formatted INR/currency values.",
      inputSchema: z.object({
        status: z
          .enum(BILL_STATUSES)
          .optional()
          .describe("Filter by status: draft, pending_review, approved, rejected, or paid."),
        vendorQuery: z
          .string()
          .trim()
          .max(120)
          .optional()
          .describe("Filter by partial vendor legal name."),
        search: z
          .string()
          .trim()
          .max(120)
          .optional()
          .describe("Search across billCode, vendor, GSTIN, invoiceNumber, or UTR reference."),
        financialYear: z
          .string()
          .trim()
          .max(20)
          .optional()
          .describe("Indian April–March Financial Year filter, e.g. 'FY 2026-27' or '2026-27'."),
        isSyntheticDemo: z
          .boolean()
          .optional()
          .describe("Filter synthetic demo bills (true/false)."),
        needsReviewOnly: z
          .boolean()
          .optional()
          .describe("If true, return only bills flagged for human review."),
        overdueOnly: z
          .boolean()
          .optional()
          .describe("If true, return only unpaid bills past due date in IST."),
        limit: z
          .number()
          .int()
          .min(1)
          .max(50)
          .optional()
          .describe("Maximum bills to return (1–50, default 20)."),
      }),
    },
    async (args) => {
      try {
        const result = await deps.listBills(DEMO_WORKSPACE_SLUG, {
          status: args.status,
          vendorQuery: args.vendorQuery,
          search: args.search,
          financialYear: args.financialYear,
          isSyntheticDemo: args.isSyntheticDemo,
          needsReviewOnly: args.needsReviewOnly,
          overdueOnly: args.overdueOnly,
          limit: args.limit ?? 20,
        });

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  count: result.bills.length,
                  workspace: result.summary.workspace,
                  bills: result.bills,
                },
                null,
                2,
              ),
            },
          ],
        };
      } catch (error) {
        return toolErrorResponse(error);
      }
    },
  );

  server.registerTool(
    "get_bill",
    {
      title: "Get Vendor Bill Detail",
      description:
        "Retrieve full details of a single vendor bill by billCode (e.g. 'CL-1001') or UUID, including GST breakdown, line items (with HSN/SAC), human review flags, and audit log history.",
      inputSchema: z.object({
        billIdOrCode: z
          .string()
          .trim()
          .min(2)
          .max(64)
          .describe("The unique billCode (e.g. 'CL-1001') or bill UUID."),
      }),
    },
    async ({ billIdOrCode }) => {
      try {
        const detail = await deps.getBill(DEMO_WORKSPACE_SLUG, billIdOrCode);
        return {
          content: [{ type: "text", text: JSON.stringify(detail, null, 2) }],
        };
      } catch (error) {
        return toolErrorResponse(error);
      }
    },
  );

  server.registerTool(
    "update_bill",
    {
      title: "Update Bill Non-Financial Metadata",
      description:
        "Update permitted non-financial metadata and reviewerNotes on an existing bill via billCode or UUID. Strictly restricted: status transitions (approve/reject/paid), monetary amounts, GST amounts, and UTR/payment references are blocked via MCP and must be performed by an authorised human in ClearLedger.",
      inputSchema: z
        .object({
          billIdOrCode: z
            .string()
            .trim()
            .min(2)
            .max(64)
            .describe("The unique billCode (e.g. 'CL-1001') or bill UUID."),
          expenseCategory: z.string().trim().min(2).max(100).optional(),
          dueDate: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/, "dueDate must be YYYY-MM-DD.")
            .optional()
            .nullable(),
          placeOfSupply: z.string().trim().max(100).optional().nullable(),
          transactionContext: z.enum(TRANSACTION_CONTEXTS).optional(),
          vendorAddress: z.string().trim().max(400).optional().nullable(),
          vendorState: z.string().trim().max(80).optional().nullable(),
          reviewerNotes: z.string().trim().max(2000).optional().nullable(),
        })
        .passthrough(),
    },
    async (args) => {
      try {
        const { billIdOrCode, ...updates } = args;
        const result = await deps.updateBill(
          DEMO_WORKSPACE_SLUG,
          billIdOrCode,
          CLAUDE_MCP_ACTOR,
          updates,
        );
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  message: `Updated non-financial metadata on ${result.bill.billCode}.`,
                  bill: result.bill,
                  auditLogs: result.auditLogs,
                },
                null,
                2,
              ),
            },
          ],
        };
      } catch (error) {
        return toolErrorResponse(error);
      }
    },
  );

  server.registerTool(
    "get_ap_summary",
    {
      title: "Get Accounts Payable Summary",
      description:
        "Retrieve deterministic Accounts Payable metrics grouped cleanly by currency (INR primary), including total outstanding payables, pending review, approved, overdue, due in next 7 days, vendor-wise outstanding balances, and operational GST breakdown.",
      inputSchema: z.object({
        currency: z
          .string()
          .trim()
          .length(3)
          .transform((v) => v.toUpperCase())
          .optional()
          .describe("Optional 3-letter currency filter (e.g. 'INR' or 'USD')."),
      }),
    },
    async ({ currency }) => {
      try {
        const { summary } = await deps.listBills(DEMO_WORKSPACE_SLUG, { limit: 1 });
        const filteredSummary = currency
          ? {
              ...summary,
              byCurrency: summary.byCurrency.filter((b) => b.currency === currency),
            }
          : summary;

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(filteredSummary, null, 2),
            },
          ],
        };
      } catch (error) {
        return toolErrorResponse(error);
      }
    },
  );
}

export function createClearLedgerMcpHttpHandler(
  customDeps: Partial<ClearLedgerMcpDeps> = {},
): (request: Request) => Promise<Response> {
  const deps: ClearLedgerMcpDeps = { ...DEFAULT_DEPS, ...customDeps };

  const mcpHandler = createMcpHandler(
    (server) => {
      registerClearLedgerTools(server, deps);
    },
    {
      serverInfo: {
        name: "clearledger-mcp",
        version: "1.0.0",
      },
      telemetry: false,
    },
  );

  const authedHandler = withMcpAuth(
    mcpHandler,
    (_req, bearerToken) => {
      if (!deps.verifyToken(bearerToken)) {
        return undefined;
      }
      return {
        token: bearerToken ?? "",
        clientId: "claude-remote-mcp",
        scopes: ["mcp:bills"],
      };
    },
    { required: true },
  );

  return async (request: Request) => {
    const clientId = getClientIdentifier(request);
    const rate = checkRateLimit(
      "mcp_endpoint",
      clientId,
      deps.rateLimitMaxPerMinute ?? 60,
      60 * 1000,
    );
    if (!rate.allowed) {
      return new Response(
        JSON.stringify({
          error: "rate_limited",
          error_description: "Too many MCP requests. Please retry shortly.",
        }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": String(rate.retryAfterSeconds),
          },
        },
      );
    }

    return authedHandler(request);
  };
}
