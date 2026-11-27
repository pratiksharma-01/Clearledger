# ClearLedger — Build Log

## Stage A: Package Verification, Scaffolding & Schema
- Verified host tools: Node.js `v26.13.1`, npm `11.20.0`, Git `2.56.1.windows.1`.
- Verified and pinned exact versions via `npm view` + `package-lock.json`: `next@16.4.6`, `react@19.3.0`, `mcp-handler@2.4.0`, `@modelcontextprotocol/server@2.4.0`, `@modelcontextprotocol/client@2.4.0`, `zod@4.6.7`, `drizzle-orm@0.45.4`, `@neondatabase/serverless@1.2.2`, `drizzle-kit@0.31.11`, `vitest@5.1.2`.
- Removed external Google Fonts fetches from `src/app/layout.tsx` and configured `--webpack` build scripts in `package.json` to prevent Windows Node v26 Turbopack CSS worker panics.
- Designed Drizzle PostgreSQL schema (`src/db/schema.ts`) with `workspaces`, `vendors`, `bills`, `bill_line_items`, `bill_audit_logs`, `bigint` paise columns (`mode: "bigint"`), `currency`, `placeOfSupply`, `transactionContext`, and duplicate invoice index.

## Stage B: Deterministic Core Logic, RBAC & Backend APIs
- Implemented `src/lib/money.ts` (`bigint` minor-unit parsing/formatting, `en-IN` grouping, `DD/MM/YYYY`, `Asia/Kolkata` IST, April–March FY helpers).
- Implemented `src/lib/gst.ts` (deterministic arithmetic reconciliation + non-advisory review flags without inferring tax applicability from GSTIN state codes).
- Implemented `src/lib/rbac.ts`, `src/lib/auth.ts`, `src/lib/rate-limit.ts`, `src/lib/csv.ts`, `src/lib/bill-service.ts`, and REST routes (`/api/health`, `/api/auth/*`, `/api/bills*`).
- Verified 15/15 unit tests passing across 4 test files.

## Stage C: Remote Streamable HTTP MCP v2 Server (`/api/mcp`)
- Implemented `src/lib/mcp-server.ts` and `src/app/api/mcp/route.ts` on pure MCP SDK v2 (`mcp-handler@2.4.0` + `@modelcontextprotocol/server@2.4.0`), protected by constant-time Bearer token auth (`withMcpAuth`) and rate limiting (`429`).
- Exposed `create_bill`, `list_bills`, `get_bill`, restricted `update_bill` (with `.passthrough()` so unauthorized status/amount/UTR attempts trigger `PermissionDeniedError` and log `unauthorized_attempt`), and `get_ap_summary`.
- Verified 3/3 independent `@modelcontextprotocol/client@2.4.0` `StreamableHTTPClientTransport` tests (18/18 total tests).

## Stage D: India-First Frontend SaaS UI
- Built `/login` (`Finance Admin` & `AP Reviewer` presets, server-verified credentials), `/` Dashboard (INR KPI cards, Vendor-wise Outstanding, Operational GST Breakdown, filters, `+ New Bill` modal, CA CSV export), and `/bills/[id]` (editable GSTIN/HSN-SAC line items, live `bigint` preview, role-gated `Approve`/`Reject`/`Mark as Paid (UTR)`/`Delete`, immutable audit timeline).
- Added API route/auth boundary tests (`21/21` total tests) and resolved React 19 ESLint rules (`0` errors, `0` warnings).

## Stage E Part 1: Seed Script, Zero-AI Audit & Handover Docs
- Created idempotent `src/db/seed.ts` (7 synthetic Indian MSME bills across `draft`, `pending_review`, `approved`, `rejected`, `paid` + 1 USD SaaS bill + 1 flagged mismatch bill, keeping `MeghCloud` unseeded for the live demo).
- Created independent `scripts/verify-mcp-remote.ts` for live HTTPS validation.
- Completed Zero-AI audit across `package.json`, `package-lock.json`, `.env.example`, `src/`, and `scripts/` (0 AI SDKs or keys found).
- Authored `README.md`, `MCP_DOCUMENTATION.md`, `TEST_REPORT.md`, `SECURITY_NOTES.md`, `DEMO_RUNBOOK.md`, `PITCH_SCRIPT.md`, `BUSINESS_MODEL.md`, and `BUILD_LOG.md`.
