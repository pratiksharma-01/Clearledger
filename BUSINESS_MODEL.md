# ClearLedger — India-First Business Model & Economics

> **Strict Transparency Notice:** ClearLedger is currently an academic/assignment demonstration built at **₹0 additional expenditure**. No customer traction, revenue, or survey validation is claimed. All future revenue forecasts and scaling costs below are **transparent estimates**, separated clearly from **actual published infrastructure rates** and **provisional competitor pricing**.

---

## 1. Ideal Customer Profile & Value Proposition

- **Target Market:** Indian MSMEs, startups, boutique agencies, and consulting firms (5–50 employees, ~15–300 vendor bills/month).
- **Buyer Personas:** Business Founders, Finance Managers, Operations Leads, and Chartered Accountant (CA) Coordinators.
- **Core Problem:** Vendor bills arrive over email/WhatsApp/PDFs across intra-state (`CGST + SGST`), inter-state (`IGST`), unregistered, and foreign SaaS formats. Re-keying GSTINs, HSN/SAC codes, tax components, and due dates into spreadsheets wastes hours, invites duplicate payouts, and leaves UTR references scattered.
- **Value Proposition:** Customers use their own Claude Free/Pro plan to parse unstructured vendor invoices via MCP at **₹0 AI cost to ClearLedger**, while ClearLedger provides the persistent PostgreSQL AP queue, `bigint` arithmetic verification, non-advisory tax-mismatch flags, role-gated approvals, UTR tracking, and CA-ready CSV exports.

---

## 2. Provisional Indian Competitor Landscape (INR)

> **Verification Status:** Figures below were gathered from web search summaries referencing vendor pricing pages on **27 Nov 2026** and are marked **`[Provisional — pending direct official-page verification]`** until directly confirmed on each vendor's live official URL.

| Product | Reference URL | Provisional Monthly / Annual Rates (Excl. 18% GST) | Status | ClearLedger Differentiation |
|---|---|---|---|---|
| **Zoho Books India** | `zoho.com/in/books/pricing/` | Free (<₹25L rev); Standard ₹899/mo (₹749/mo annual); Professional ₹1,799/mo (₹1,499/mo annual); Premium ₹3,599/mo (₹2,999/mo annual) | **Provisional** | Full accounting suite; does not offer zero-AI-markup Claude MCP intake + lightweight pre-accounting AP approval queue. |
| **Zoho Expense India** | `zoho.com/in/expense/pricing/` | Free (≤3 users); Standard ₹99/user/mo (₹79/user/mo annual, min 5 users); Premium ₹199/user/mo (₹149/user/mo annual, min 5 users) | **Provisional** | Employee travel/receipt reimbursement tool with per-seat minimums; ClearLedger focuses on vendor AP bills, GSTIN/SAC review, and UTR tracking. |
| **Refrens India** | `refrens.com/pricing` | Free (15 docs); Lite ~₹742/mo annual; Plus ~₹1,408/mo annual; Pro ~₹2,575/mo annual; Enterprise ~₹3,742/mo annual | **Provisional** | Outward invoicing & full ERP suite; vendor approval workflows sit in higher enterprise tiers. |

---

## 3. Proposed ClearLedger Subscription Pricing (INR)

| Plan | Scope | Monthly (Excl. GST) | Monthly (Incl. 18% GST) | Annual Equivalent / Mo (Excl. GST) | Annual Total (Incl. 18% GST) |
|---|---|---:|---:|---:|---:|
| **Starter** | Up to 15 bills/mo, 1 user, Claude MCP intake | ₹0 | ₹0 | ₹0 | ₹0 |
| **Growth** *(Core)* | Up to 150 bills/mo, 3 users (Admin + Reviewer + CA view), GST split & mismatch flags, UTR ledger, CA CSV | ₹999.00 | ₹1,178.82 | ₹799.00 (`₹9,588/yr`) | ₹11,313.84/yr |
| **Business** | Up to 500 bills/mo, 10 users, multi-currency foreign SaaS tracking, vendor aging | ₹2,499.00 | ₹2,948.82 | ₹1,999.00 (`₹23,988/yr`) | ₹28,305.84/yr |

---

## 4. Infrastructure Costs: Demo (₹0) vs. Commercial Launch

*(Reference exchange rate checked 27 Nov 2026: **1 USD ≈ ₹92.80**, Nov 2026 observed range ₹92.24–₹95.16)*

1. **Current Academic / Demo Hosting (Actual Cost = ₹0.00):**
   - **Vercel Hobby:** `$0/mo` (no credit card; **strictly non-commercial use only**; 100 GB transfer, 60s max function duration).
   - **Neon Free:** `$0/mo` (no credit card; 1 GB storage, 100 CU-hours/mo, scales to zero after 5 min idle).
   - **AI Inference API Cost:** **₹0.00** (zero AI inside ClearLedger).
2. **Commercial Launch Hosting (Separate from Demo Hosting):**
   - **Vercel Pro (Published Base Rate):** `$20/developer seat/mo` (`≈ ₹1,856/mo` excl. taxes; permits commercial SaaS use, includes `$20` usage credit & 1 TB transfer).
   - **Neon Launch (Published Usage Rates):** `$0` base + `$0.106/CU-hr` active compute + `$0.35/GB-month` storage.
   - **Estimated Early-Scale DB + Ops Overhead *(Estimate)*:** `~₹650–₹1,400/mo` for Neon usage at 50–150 active workspaces + `~₹1,000–₹2,000/mo` for domain/transactional email/error monitoring.
   - **Estimated Total Fixed + Semi-Fixed Commercial Infra *(Estimate)*:** `~₹3,500–₹5,300/mo` for the first ~100 workspaces (`~₹35–₹55` per workspace/month), yielding **>85% estimated gross margin** on a ₹999/mo Growth plan because AI token costs are ₹0.

---

## 5. Customer Acquisition & Conservative 1-Year / 3-Year Projections (Estimates)

- **First 100 Customers GTM:**
  1. Chartered Accountant (CA) & fractional CFO partner channel (free CA-view seat drives MSME client referrals).
  2. Claude / MCP connector directories & Indian startup founder communities (Bengaluru, Mumbai, NCR).
  3. Product-led Starter tier (₹0 for 15 bills/mo) converting once monthly bill volume crosses 15 invoices.
- **Conservative Financial Projections (Purely Illustrative Assumptions, Excl. GST):**
  - *Assumptions:* Blended paid ARPU ≈ `₹1,199/mo` (85% Growth ₹999 + 15% Business ₹2,499); 3% monthly churn; commercial hosting `~₹4,000–₹15,000/mo` scaling modestly with DB compute; blended estimated CAC via CA referrals & content ≈ `₹2,500` (payback ~2.1 months).
  - **End of Year 1 *(Estimate)*:** ~60 paying workspaces → MRR `~₹71,940` → Annualized Run Rate (ARR) **`~₹8.63 lakh`**.
  - **End of Year 3 *(Estimate)*:** ~350 paying workspaces → MRR `~₹4,19,650` → Annualized Run Rate (ARR) **`~₹50.36 lakh`**.
