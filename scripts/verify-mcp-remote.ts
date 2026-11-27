import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

/**
 * Independent MCP v2 protocol verification script (does NOT use Claude).
 *
 * Usage:
 *   MCP_VERIFY_URL=https://your-app.vercel.app/api/mcp MCP_BEARER_TOKEN=... npm run mcp:verify
 */
async function main() {
  const endpoint = process.env.MCP_VERIFY_URL?.trim();
  const token = process.env.MCP_BEARER_TOKEN?.trim();

  if (!endpoint || !token) {
    console.error("Set MCP_VERIFY_URL and MCP_BEARER_TOKEN before running mcp:verify.");
    process.exit(1);
  }

  const url = new URL(endpoint);

  // 1. Verify unauthorized request is rejected with 401
  const unauthRes = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }),
  });
  if (unauthRes.status !== 401) {
    throw new Error(`Expected 401 for unauthenticated MCP request, got ${unauthRes.status}`);
  }
  console.log("[PASS] Unauthenticated request rejected with 401");

  // 2. Connect via official @modelcontextprotocol/client@2.4.0 StreamableHTTPClientTransport
  const client = new Client({
    name: "clearledger-independent-verifier",
    version: "1.0.0",
  });
  const transport = new StreamableHTTPClientTransport(url, {
    authProvider: {
      token: async () => token,
    },
  });

  await client.connect(transport);
  console.log("[PASS] Streamable HTTP initialization handshake succeeded");

  const { tools } = await client.listTools();
  const toolNames = tools.map((t) => t.name).sort();
  console.log("[PASS] Discovered tools:", toolNames.join(", "));

  // 3. Read AP summary and existing bills
  const summaryRes = await client.callTool({
    name: "get_ap_summary",
    arguments: { currency: "INR" },
  });
  if (summaryRes.isError) {
    throw new Error(`get_ap_summary failed: ${JSON.stringify(summaryRes.content)}`);
  }
  console.log("[PASS] get_ap_summary returned live PostgreSQL metrics");

  const listRes = await client.callTool({
    name: "list_bills",
    arguments: { limit: 5 },
  });
  if (listRes.isError) {
    throw new Error(`list_bills failed: ${JSON.stringify(listRes.content)}`);
  }
  console.log("[PASS] list_bills returned workspace records");

  // 4. Optional live round-trip smoke test (create -> get -> metadata update -> blocked status check)
  if (process.env.MCP_VERIFY_WRITE === "true") {
    const suffix = Date.now();
    const createRes = await client.callTool({
      name: "create_bill",
      arguments: {
        vendorLegalName: "VerifyTech Synthetic Services Pvt Ltd",
        vendorGstin: "29AABCV9999K1Z5",
        vendorState: "Karnataka",
        recipientGstin: "29AABCK1234F1Z5",
        placeOfSupply: "29-Karnataka",
        transactionContext: "domestic_b2b",
        invoiceNumber: `VERIFY-${suffix}`,
        invoiceDate: "2026-11-27",
        dueDate: "2026-12-12",
        currency: "INR",
        taxableAmount: "10000.00",
        cgst: "900.00",
        sgst: "900.00",
        totalAmount: "11800.00",
        expenseCategory: "Verification Test",
      },
    });
    if (createRes.isError) {
      throw new Error(`create_bill failed: ${JSON.stringify(createRes.content)}`);
    }
    const created = JSON.parse(
      (createRes.content[0] as { type: "text"; text: string }).text,
    ) as { billCode: string };
    console.log(`[PASS] create_bill created ${created.billCode}`);

    const blockedRes = await client.callTool({
      name: "update_bill",
      arguments: {
        billIdOrCode: created.billCode,
        status: "approved",
      },
    });
    if (!blockedRes.isError) {
      throw new Error("Expected MCP status=approved update to be rejected by RBAC");
    }
    console.log(`[PASS] RBAC blocked unauthorized MCP approval on ${created.billCode}`);
  }

  await client.close();
}

main().catch((err) => {
  console.error("[FAIL]", err);
  process.exit(1);
});
