# ClearLedger — Zero-Cost Project Register

**Project Policy:** Strictly **₹0 additional expenditure**. ClearLedger is a non-commercial assignment/academic demonstration project. No paid plans, no credit-card-dependent trials, and no automatic upgrades are permitted.

**Last Updated:** 2026-11-28 (IST)

---

## 1. Development & Local Tooling (Verified Installed)

| Tool / Software | Verified Version / License | Cost (INR) | Payment Card Required? | Usage Limits / Constraints | Cost-Trigger Risk | Current Status |
|---|---|---:|---|---|---|---|
| **Google Antigravity + Existing AI Pro** | Existing development environment | ₹0 additional | No additional card | Used strictly for coding, debugging, and project management (**zero AI inside ClearLedger**) | None | Active |
| **Node.js LTS** | **`v26.13.1`** (MIT) | ₹0 | No | Local runtime (`node`, `npm 11.20.0`, `npx 11.20.0`) | None | **Verified Installed** |
| **Git for Windows** | **`2.56.1`** (GPLv2) | ₹0 | No | Local version control | None | **Verified Installed** |

---

## 2. Pinned Open-Source Application Dependencies (₹0)

All package versions below were verified via `npm view` and installed with exact pinning (`package-lock.json` generated, **0 vulnerabilities** on runtime dependencies; **zero AI SDKs** present):

| Package | Pinned Version | Role | License |
|---|---|---|---|
| `next` | `16.4.6` | Full-stack Next.js App Router + API routes | MIT |
| `react` / `react-dom` | `19.3.0` | UI runtime | MIT |
| `mcp-handler` | `2.4.0` | Streamable HTTP MCP route adapter for Next.js (`createMcpHandler`, `withMcpAuth`) | Apache-2.0 |
| `@modelcontextprotocol/server` | `2.4.0` | Official MCP TypeScript SDK **v2** server (`McpServer`) | Apache-2.0 |
| `@modelcontextprotocol/client` *(dev)* | `2.4.0` | Official MCP TypeScript SDK **v2** client (`StreamableHTTPClientTransport`) for independent testing | Apache-2.0 |
| `zod` | `4.6.7` | Strict schema validation (`mcp-handler@2.4.0` compatible) | MIT |
| `drizzle-orm` | `0.45.4` | Type-safe PostgreSQL ORM (`bigint` paise minor units) | Apache-2.0 |
| `@neondatabase/serverless` | `1.2.2` | Serverless HTTP driver for Neon PostgreSQL | MIT |
| `drizzle-kit` *(dev)* | `0.31.11` | Schema migrations / push | Apache-2.0 |
| `tailwindcss` / `@tailwindcss/turbopack` | `4.3.3` | Utility styling | MIT |
| `lucide-react` | `1.82.0` | UI icons | ISC |
| `typescript` *(dev)* | `5.9.3` | Static type checking | Apache-2.0 |
| `vitest` *(dev)* | `5.1.2` | Unit & integration test runner | MIT |
| `tsx` *(dev)* | `4.23.15` | TypeScript script runner | MIT |

*(Note: `npm install` flagged 3 `esbuild` postinstall scripts not yet covered by npm 11 `allowScripts`. If `vitest` or `tsx` requires `esbuild` native binary execution, we will run `node --test` or approve only `esbuild` locally at ₹0 cost.)*

---

## 3. External Hosting, Database & Testing Services

> **Important Distinction:** Free-tier hosting/database services below are evaluated **strictly for non-commercial assignment demonstration**. Do not assume commercial rights on non-commercial hobby tiers.

| Service | Tier | Cost (INR) | Payment Card Required? | Known Limits & Behavior | Verification Status | Cost-Trigger Risk | Current Status |
|---|---|---|---|---|---|---|---|
| **GitHub** | Free | ₹0 | No | Unlimited public/private repos; Actions free minutes quota applies for private repos (`[Provisional — verify if CI added]`) | Standard free personal tier | None unless upgrading or adding paid seats/minutes | **Connected (₹0 Free)** — `https://github.com/pratiksharma-01/Clearledger.git` (`main`) |
| **Vercel** | Hobby (Non-Commercial) | ₹0 (`$0/mo`) | No | **Strictly non-commercial use only.** Limits reported in search (`2026-11-27`): 100 GB Fast Data Transfer/mo, 1M Function/Edge requests/mo, 4 hrs Function Active CPU/mo, **60s max function duration**, 1 concurrent build. Hard caps pause/throttle instead of auto-billing. | **Provisional** — verify directly on `vercel.com/pricing` & `vercel.com/docs/limits` before commercial planning | Low (caps throttle rather than bill unless Pro/trial is manually enabled; **do not** start Pro trial) | **Connected (₹0 Hobby)** — Live at `https://clearledger-ap.vercel.app` (verified 2026-11-28 IST) |
| **Neon** | Free | ₹0 (`$0/mo`) | No | Permanent free tier reported in search (`2026-11-27`): 1 GB storage/project, 100 CU-hours/mo, 5 GB egress/mo, up to 2 CU, 6-hr history, **scales to zero after 5 min inactivity** (~500 ms–2 s cold start on first query). Suspends until next cycle if quota exceeded. | **Provisional** — verify directly on `neon.com/pricing` before commercial planning | None unless manually upgraded to Launch/Scale | **Connected (₹0 Free)** — Schema pushed & 7 synthetic bills seeded + live MCP `CL-1008` verified |
| **Claude (Anthropic)** | Existing Claude Free Account | ₹0 | No | Limited to **1 custom remote MCP connector** via public HTTPS (port 443, Streamable HTTP). | Verified via Claude Help Center search (`2026-11-27`) and live end-to-end test (`2026-11-28 IST`) | None (existing Free account, ₹0) | **Verified Live (₹0 Free)** — Connected to `https://clearledger-ap.vercel.app/api/mcp`; `create_bill` end-to-end test passed |

---

## 4. Operational Cost-Control Rules

1. **Zero-Card Gate:** Reject any service or trial requiring credit/debit card details unless explicitly approved by the project owner.
2. **Quota Watch:** Before testing or demo recording, verify Neon CU-hours/storage and Vercel Hobby bandwidth/CPU remain well below free-tier ceilings.
3. **No Silent Upgrades:** Never click "Start Pro Trial" or enable pay-as-you-go billing on Vercel, Neon, or any third-party service.
4. **Local Fallback Plan:** If any remote free-tier service becomes unavailable or hits a hard quota, stop, notify the project owner immediately, and propose a zero-cost local/alternative workflow before proceeding.
