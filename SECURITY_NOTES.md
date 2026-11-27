# ClearLedger — Security Notes & Zero-AI Audit

## 1. Zero-AI Compliance Audit (Verified 2026-11-27)

- **Packages Checked:** Inspected all runtime and dev dependencies in `package.json` and scanned `package-lock.json`, `.env.example`, `src/`, and `scripts/` for AI SDKs or LLM credentials (`anthropic`, `openai`, `@google/genai`, `generative-ai`, `langchain`, `llamaindex`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`).
- **Result:** **0 matches.** The application uses purely deterministic software logic, Zod v4 validation, Drizzle ORM PostgreSQL queries, and React/Next.js rendering.
- *(Note: `@modelcontextprotocol/server` and `@modelcontextprotocol/client` are Apache-2.0 protocol transport SDKs with zero LLM API calls or model inference.)*

---

## 2. Authentication, Authorization & Secrets Handling

- **MCP Endpoint (`/api/mcp`):**
  - Protected via `withMcpAuth(..., { required: true })` and `verifyMcpBearerToken`.
  - Uses SHA-256 + `crypto.timingSafeEqual` for constant-time comparison against server-side `process.env.MCP_BEARER_TOKEN`.
  - Missing or invalid `Authorization: Bearer ...` returns `401 Unauthorized`.
- **Web Application Sessions:**
  - Signed with HMAC-SHA256 using server-side `process.env.SESSION_SECRET` (fails closed in `production` if missing or `< 16` chars).
  - Stored in `HttpOnly`, `SameSite=Lax`, `Secure` (in production) cookie `clearledger_session` with 12-hour expiry.
  - Zero credentials, database strings, or MCP tokens exist in `NEXT_PUBLIC_*` variables or client bundles.
- **Role-Based Access Control (`src/lib/rbac.ts`):**
  - `claude_mcp`: Cannot approve, reject, mark paid, record UTR, or alter amounts/GST/currency after creation; blocked attempts throw `403 PermissionDeniedError` and log `unauthorized_attempt` in `bill_audit_logs`.
  - `reviewer`: Can edit bill fields and approve/reject; blocked from marking `paid`, setting `paymentReference` (UTR), or deleting bills.
  - `finance_admin`: Can approve/reject, mark `approved` bills as `paid` with mandatory `paymentMethod` + UTR reference, and delete bills.

---

## 3. Input Validation, Rate Limiting & Data Safety

- **Workspace Scoping:** Every DB query filters explicitly by `workspaceId` (`kaveri-digital-studio`).
- **SQL Injection & Floating-Point Protection:** Parameterized Drizzle ORM queries; all monetary values stored as PostgreSQL `bigint` minor units (paise/cents) and calculated strictly via integer `bigint` math.
- **CSV Formula Injection Neutralization:** `src/lib/csv.ts` prefixes leading `=`, `+`, `-`, `@`, `\t`, `\r` characters with `'` before exporting.
- **Rate Limiting (`src/lib/rate-limit.ts`):**
  - `/api/auth/login`: 20 requests / 15 min per client IP (`429 Retry-After`).
  - `/api/mcp`: 60 requests / min per client IP (`429 Retry-After`).
  - `/api/bills*`: 30–120 requests / min per client IP depending on read/write/export route.
- **Synthetic Data Only:** All seeded vendors, GSTINs, invoices, and UTR references are synthetic demonstration records.
