# ClearLedger — Remote MCP Documentation (SDK v2 / Streamable HTTP)

## 1. Endpoint & Transport

- **Local Development URL:** `http://localhost:3000/api/mcp`
- **Production URL (Stage E Part 2):** `https://<your-deployed-domain>.vercel.app/api/mcp` *(HTTPS on port 443; pending live deployment)*
- **Transport:** **Streamable HTTP** (`GET`, `POST`, `DELETE`) implemented via `mcp-handler@2.4.0` + `@modelcontextprotocol/server@2.4.0` + `zod@4.6.7` (pure MCP SDK v2; zero legacy v1 `@modelcontextprotocol/sdk` imports).
- **Authentication:** Bearer Token in the `Authorization` header:
  - Header Name: `Authorization`
  - Header Value: `Bearer <MCP_BEARER_TOKEN>`
  - Verified server-side in constant time (`crypto.timingSafeEqual`). Missing or invalid tokens return `401 Unauthorized`.
- **Rate Limit:** 60 requests / minute per client IP (`429 Retry-After`).

---

## 2. Exposed MCP Tools (5 Tools)

### 1. `create_bill`
Creates a new vendor bill in workspace `kaveri-digital-studio` (`source: "claude_mcp"`), runs deterministic GST arithmetic & non-advisory review checks, prevents duplicate `(vendorLegalName, invoiceNumber)`, and writes an audit entry.
- **Required fields:** `vendorLegalName`, `invoiceNumber`, `invoiceDate` (`YYYY-MM-DD`), `taxableAmount`, `totalAmount`, `expenseCategory`.
- **Optional fields:** `vendorGstin`, `vendorAddress`, `vendorState`, `recipientGstin`, `placeOfSupply`, `transactionContext` (`domestic_b2b | rcm_applicable | import_of_services | exempt_or_nil | composition_vendor | unregistered_vendor | unknown`), `dueDate` (`YYYY-MM-DD`), `currency` (default `"INR"`), `cgst`, `sgst`, `igst`, `cess`, `status` (`"draft"` or `"pending_review"` only), `reviewerNotes`, `lineItems[]` (`description`, `hsnSac`, `quantity`, `unitPrice`, `taxableAmount`, `cgst`, `sgst`, `igst`, `cess`, `totalAmount`).
- **RBAC rule:** Attempting to pass `status: "approved"`, `"rejected"`, or `"paid"` is rejected (`isError: true`).

### 2. `list_bills`
Lists bills with `bigint`-safe paise strings, formatted INR/currency values, `DD/MM/YYYY` dates, and review flags.
- **Optional filters:** `status`, `vendorQuery`, `search`, `financialYear` (e.g. `"FY 2026-27"`), `isSyntheticDemo`, `needsReviewOnly`, `overdueOnly`, `limit` (1–50).

### 3. `get_bill`
Retrieves full bill details, line items (`HSN/SAC`), review flags, and `bill_audit_logs` by `billCode` (e.g. `"CL-1001"`) or UUID.

### 4. `update_bill`
Updates **only** permitted non-financial metadata and `reviewerNotes` on an existing bill (`expenseCategory`, `dueDate`, `placeOfSupply`, `transactionContext`, `vendorAddress`, `vendorState`, `reviewerNotes`).
- **RBAC enforcement:** Attempting to include `status`, `paymentReference`, `paymentMethod`, `taxableAmount`, GST fields, or `totalAmount` fails with `isError: true` and writes an `unauthorized_attempt` entry to `bill_audit_logs`.

### 5. `get_ap_summary`
Returns live operational AP metrics grouped cleanly by currency (`INR` primary), including total outstanding payables, pending review count/amount, approved count/amount, overdue count/amount, due in next 7 days, top vendor-wise outstanding amounts, and operational GST breakdown.
- **Optional filter:** `currency` (3-letter ISO code).

---

## 3. Independent Pre-Claude Verification (`@modelcontextprotocol/client@2.4.0`)

Test the live deployed HTTPS endpoint without touching Claude Free:

```bash
MCP_VERIFY_URL="https://<your-deployed-domain>.vercel.app/api/mcp" \
MCP_BEARER_TOKEN="<your-token>" \
MCP_VERIFY_WRITE="true" \
npm run mcp:verify
```

---

## 4. Connecting to Claude Free (Final Live Test Only)

> **Important:** Perform these steps **only** after Stage E Part 2 live deployment & independent verification pass. Claude Free allows **1 custom remote MCP connector**.

1. Sign into **claude.ai** on your fresh Claude Free account.
2. Open **Customize** → **Connectors** → **Add custom connector** (remote Web connector).
3. Enter:
   - **Connector name:** `ClearLedger AP`
   - **Remote MCP server URL:** `https://<your-deployed-domain>.vercel.app/api/mcp`
4. In **Authentication / Custom Request Headers** (verify exact UI labels in Claude at connection time):
   - Add header `Authorization` with exact value: `Bearer <MCP_BEARER_TOKEN>` *(Claude sends header values verbatim without auto-adding `Bearer`)*.
5. Save the connector, start a new conversation, ensure **ClearLedger AP** is enabled in the conversation's connector toggles, and run the deterministic prompt from [DEMO_RUNBOOK.md](./DEMO_RUNBOOK.md).
