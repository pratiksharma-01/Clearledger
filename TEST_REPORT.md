# ClearLedger — Test Report

**Last Verified:** 2026-11-28 03:13 IST — Stage E Complete (Live Claude Free + Neon Free + Vercel Hobby End-to-End Verified)

---

## 1. Automated Verification Matrix (Executed & Observed)

| Check / Suite | Scope Covered | Expected Result | Actual Observed Result | Status |
|---|---|---|---|---|
| `src/lib/__tests__/money.test.ts` (4 tests) | `bigint` paise parsing, zero float drift, `en-IN` grouping (`₹1,00,000.00`), arbitrary `bigint` precision (`> MAX_SAFE_INTEGER`), `DD/MM/YYYY`, April–March FY, IST overdue/7-day math | 4/4 pass | 4/4 passed (`11–16ms`) | **PASS** |
| `src/lib/__tests__/gst.test.ts` (3 tests) | Reconciled Karnataka invoice math, non-inference from GSTIN state codes alone, flagging arithmetic mismatch / mixed CGST+IGST / malformed GSTIN / missing context | 3/3 pass | 3/3 passed (`5–7ms`) | **PASS** |
| `src/lib/__tests__/rbac.test.ts` (3 tests) | `claude_mcp` restricted to `draft`/`pending_review` & metadata notes, `reviewer` approve/reject only, `finance_admin` `mark_paid` with mandatory UTR, paid-bill lock | 3/3 pass | 3/3 passed (`6–11ms`) | **PASS** |
| `src/lib/__tests__/auth-csv-summary.test.ts` (5 tests) | HMAC session sign/verify/tamper/expiry, constant-time Bearer token check, rate limiter `429`, `bigint`-safe CSV export + formula-injection neutralization, currency-isolated AP summary | 5/5 pass | 5/5 passed (`13–66ms`) | **PASS** |
| `src/lib/__tests__/mcp-server.test.ts` (3 tests) | `@modelcontextprotocol/client@2.4.0` `StreamableHTTPClientTransport` handshake, `401` auth rejection, `tools/list` (5 tools), `create_bill`, duplicate guard, `list_bills` FY/vendor filters, `update_bill` metadata vs blocked `status`/`paymentReference` + `unauthorized_attempt` audit log, `get_ap_summary`, `429` rate limit | 3/3 pass | 3/3 passed (`200–316ms`, in-memory bill-service deps over direct fetch bridge) | **PASS** |
| `src/lib/__tests__/api-routes.test.ts` (3 tests) | `/api/health` (`zeroAi: true`, `INR`, `Asia/Kolkata`), `401` unauthenticated guard across `/api/bills`, `/api/bills/[id]`, `/api/bills/export`, `HttpOnly` cookie login/session/logout | 3/3 pass | 3/3 passed (`78–116ms`) | **PASS** |
| `npx tsc --noEmit` | Full TypeScript strict check (`ES2022`, zero errors) | 0 errors | 0 errors | **PASS** |
| `npm run lint` | Next.js + React 19 ESLint rules | 0 errors, 0 warnings | 0 errors, 0 warnings | **PASS** |
| `npm run build` (`next build --webpack`) | Production compilation of all 12 App & API routes | Build succeeds | Compiled in 2.9s, TS finished in 5.1s, 12 routes built | **PASS** |
| Zero-AI Source & Lockfile Audit | Search `package.json`, `package-lock.json`, `.env.example`, `src/`, `scripts/` for AI SDKs/keys | 0 runtime AI SDKs or keys | 0 matches found | **PASS** |

---

## 2. Live Database, Deployment & End-to-End Browser Checks (Stage E Part 2)

> **Verified Live Status (2026-11-28 IST):** All pre-Claude infrastructure, API, MCP v2, and browser UI checks passed against `https://clearledger-ap.vercel.app` and Neon Free PostgreSQL.

| Check | Expected Result | Actual Observed Result | Status |
|---|---|---|---|
| `npm run db:push` & `npm run db:seed` against Neon Free | Schema pushed; 7 synthetic Indian MSME bills seeded idempotently | `[✓] Changes applied`; Seed #1: `Inserted: 7, skipped: 0`; Seed #2: `Inserted: 0, skipped: 7` | **PASS** |
| Live HTTPS `GET /api/health` on Vercel | HTTP `200`, valid TLS certificate on port 443 | HTTP `200` on `https://clearledger-ap.vercel.app/api/health` (`ok: true`, `zeroAi: true`, `INR`, `Asia/Kolkata`, `FY 2026-27`, `28/11/2026, 02:46 IST`) | **PASS** |
| Independent `npm run mcp:verify` against live `https://clearledger-ap.vercel.app/api/mcp` | `401` unauth check, Streamable HTTP handshake, tool discovery, `create_bill` persisted in Neon, RBAC rejection verified | All 7 checks passed (`401` rejected, Streamable HTTP handshake OK, 5 tools discovered, `get_ap_summary` + `list_bills` OK, `create_bill` created `CL-1008`, RBAC blocked unauthorized `approved` update on `CL-1008`) | **PASS** |
| Live Browser UI Verification | Login as `reviewer` & `finance_admin`, Tailwind CSS styling, 7 seeded bills, `CL-1004` mismatch flag, bill persistence, role gating | Verified by owner on `https://clearledger-ap.vercel.app`: Tailwind styling, Finance Admin login, 7 seeded bills, `CL-1004` mismatch flag, bill persistence, and AP Reviewer role gating all passed | **PASS** |
| Fresh Claude Free Final Connector Test | Manual connection & 2-minute live demo verification after `READY FOR FINAL CLAUDE FREE TEST` | Verified live on `claude.ai` Free: connected to `https://clearledger-ap.vercel.app/api/mcp`, created draft vendor bill in `pending_review` status via `create_bill`, and appeared immediately on the live Vercel dashboard | **PASS** |
