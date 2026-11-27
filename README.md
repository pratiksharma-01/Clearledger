# ClearLedger — India-First Accounts Payable & Vendor Bill Hub

ClearLedger is an India-first Accounts Payable (AP) and vendor bill approval application built for the **Volopay Product & Tech Assignment** (*"Build a business that runs on Claude, with no AI inside it"*).

Customers use their own Claude account to read messy Indian vendor emails, PDFs, or invoice photos and submit structured bills through **Model Context Protocol (MCP)**. ClearLedger provides everything Claude cannot do on its own: persistent PostgreSQL storage, `bigint`-exact INR & GST arithmetic reconciliation, role-gated human approvals, UTR payment tracking, immutable audit logs, and CA-ready CSV exports — with **zero AI inside the application**.

---

## Core Architecture & Constraints

- **Zero AI Inside:** Zero Anthropic, OpenAI, Gemini, or other LLM SDKs, endpoints, or API keys in dependencies or source code.
- **Zero Expenditure (₹0):** Designed for free local development and zero-cost demonstration hosting (Vercel Hobby non-commercial + Neon Free PostgreSQL). See [ZERO_COST_REGISTER.md](./ZERO_COST_REGISTER.md).
- **India-First Localization:**
  - Default currency `INR (₹)` with `en-IN` digit grouping (`₹1,00,000.00`).
  - Dates in `DD/MM/YYYY` and timestamps in `Asia/Kolkata` (`IST`).
  - April–March Financial Year (`FY 2026-27`).
  - Multi-currency support per bill (`USD`, `EUR`, `GBP`, `SGD`, etc.) grouped cleanly without mixing currencies.
- **GST-Aware (Explicitly Non-Advisory):**
  - Captures Vendor/Recipient `GSTIN`, `Place of Supply`, `Transaction Context`, `HSN/SAC`, `Taxable Value`, `CGST`, `SGST`, `IGST`, and `Cess` in integer minor units (`bigint` paise).
  - Performs deterministic arithmetic checks and flags discrepancies for human review — **does not** file GST returns, generate e-invoices, execute bank transfers, or make tax compliance determinations.

---

## Role-Based Workflow (RBAC)

| Actor | Permitted Actions | Blocked Actions |
|---|---|---|
| **Claude MCP (`claude_mcp`)** | `create_bill` (`draft`/`pending_review` only), `list_bills`, `get_bill`, `get_ap_summary`, and `update_bill` for non-financial metadata & `reviewerNotes` only | Approve, reject, mark paid, enter UTR, or alter monetary/GST/currency amounts post-creation |
| **AP Reviewer (`reviewer`)** | Edit bill details & line items, resolve review notes, `Approve` or `Reject` bills | Mark paid, enter/edit UTR payment references, delete bills |
| **Finance Admin (`finance_admin`)** | All Reviewer actions **plus** mark `Approved` bills as `Paid` with `UPI`/`NEFT`/`RTGS`/`IMPS`/`OTHER` + UTR reference, delete bills | Bypass state machine or mutate accounting totals after `Paid` |

Every action — including blocked unauthorized MCP attempts — writes an immutable row to `bill_audit_logs`.

---

## Tech Stack (Pinned Stable Versions)

- **Framework:** Next.js `16.4.6` (App Router, TypeScript `5.9.3`, Tailwind CSS `4.3.3`)
- **Remote MCP Server:** `mcp-handler@2.4.0` + `@modelcontextprotocol/server@2.4.0` + `zod@4.6.7` (Streamable HTTP at `/api/mcp`)
- **Database:** PostgreSQL (`@neondatabase/serverless@1.2.2` + `drizzle-orm@0.45.4` + `drizzle-kit@0.31.11`)
- **Testing:** `vitest@5.1.2` + `@modelcontextprotocol/client@2.4.0`

---

## Local Setup & Commands

1. Copy `.env.example` to `.env.local` and fill in your local/Neon `DATABASE_URL`, a random 64-char hex `MCP_BEARER_TOKEN`, `SESSION_SECRET`, and synthetic demo reviewer credentials:
   ```bash
   cp .env.example .env.local
   ```
2. Install dependencies from `package-lock.json`:
   ```bash
   npm ci
   ```
3. Push schema & load synthetic Indian MSME seed data:
   ```bash
   npm run db:push
   npm run db:seed
   ```
4. Run unit/integration tests, typecheck, lint, and build:
   ```bash
   npm test
   npm run typecheck
   npm run lint
   npm run build
   ```
5. Start the app locally:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000/login` and sign in using the `DEMO_FINANCE_ADMIN_EMAIL` / `DEMO_REVIEWER_EMAIL` credentials configured in your environment.

---

## Handover Documentation Index

- [MCP_DOCUMENTATION.md](./MCP_DOCUMENTATION.md) — Remote `/api/mcp` transport, tools, schemas & Claude Free connection steps
- [DEMO_RUNBOOK.md](./DEMO_RUNBOOK.md) — Deterministic 2-minute live demo prompt, verification & recovery procedure
- [PITCH_SCRIPT.md](./PITCH_SCRIPT.md) — 5-minute founder pitch script with timestamps
- [BUSINESS_MODEL.md](./BUSINESS_MODEL.md) — India-first pricing, infrastructure costs & provisional competitor research
- [SECURITY_NOTES.md](./SECURITY_NOTES.md) — RBAC, secrets handling, rate limiting & Zero-AI audit results
- [TEST_REPORT.md](./TEST_REPORT.md) — Verified test cases & live deployment verification checklist
- [BUILD_LOG.md](./BUILD_LOG.md) — Stage-by-stage implementation log
- [ZERO_COST_REGISTER.md](./ZERO_COST_REGISTER.md) — ₹0 cost control register
