# ClearLedger — Two-Minute Live Demo Runbook

**Target Duration:** ≤ 2 minutes (120 seconds)  
**Pre-Demo Warm-Up (Do 2 minutes before recording):** Open the live ClearLedger URL once so Neon Free's 5-minute scale-to-zero compute wakes up before recording.

---

## 1. Deterministic Claude Free Demonstration Prompt

Copy and paste this exact prompt into your fresh **Claude Free** conversation (with the **ClearLedger AP** custom connector enabled):

> Log this Indian vendor invoice into ClearLedger using `create_bill`. All figures are synthetic demo data:
>
> - Vendor Legal Name: MeghCloud Infrastructure Services Pvt Ltd
> - Vendor GSTIN: 29AABCM5678K1Z2
> - Vendor Address: Outer Ring Road, Bellandur, Bengaluru, Karnataka 560103
> - Vendor State: Karnataka
> - Recipient GSTIN: 29AABCK1234F1Z5
> - Place of Supply: 29-Karnataka
> - Transaction Context: domestic_b2b
> - Invoice Number: MC/2026-27/0418
> - Invoice Date: 2026-11-20
> - Due Date: 2026-12-05
> - Currency: INR
> - Expense Category: Cloud & IT Infrastructure
> - Line Item 1: Managed Kubernetes Cluster & Cloud Storage (SAC 998315), Qty 1, Taxable 35000.00, CGST 3150.00, SGST 3150.00, Total 41300.00
> - Line Item 2: CDN Bandwidth & Dedicated Support Retainer (SAC 998316), Qty 1, Taxable 15000.00, CGST 1350.00, SGST 1350.00, Total 17700.00
> - Header Totals: Taxable Value 50000.00, CGST 4500.00, SGST 4500.00, IGST 0.00, Cess 0.00, Invoice Total 59000.00
> - Reviewer Notes: Received via vendor billing email; verify SAC codes and approve for payout.

**Expected MCP Response:**
- Claude calls `create_bill` on `/api/mcp`.
- ClearLedger creates **`CL-1008`** (or next sequential `CL-XXXX`) in `pending_review` status, reconciles `₹50,000.00 + ₹4,500.00 CGST + ₹4,500.00 SGST = ₹59,000.00` (`requiresHumanReview: false`), and returns the unique `billCode` and UUID.

---

## 2. Exact Two-Minute Screen Sequence

1. **`0:00 – 0:40` (Claude Free):** Paste the prompt above → wait for Claude to invoke `create_bill` → highlight the returned `billCode` (`CL-1008`) and `₹59,000.00` confirmation.
2. **`0:40 – 1:05` (ClearLedger Dashboard):** Switch to the already signed-in `Finance Admin` tab (`https://<your-app>.vercel.app`) → click **Refresh** (or reload) → show **`CL-1008`** (`MeghCloud Infrastructure Services Pvt Ltd`, `₹59,000.00`, `Pending Review`, `Claude MCP` badge) immediately in the AP Queue and updated INR KPI totals.
3. **`1:05 – 1:45` (Human Review, Edit & Workflow):**
   - Click **Open** on `CL-1008` → view GSTINs, `29-Karnataka` Place of Supply, SAC `998315` / `998316` line items, and the green arithmetic-reconciled check.
   - Edit **Expense Category** (e.g., to `Production Cloud Hosting`) and **Reviewer Notes** (`Verified SAC 998315/998316 & GSTIN 29AABCM5678K1Z2 — approved for NEFT payout`) → click **Save Changes** → confirm green save banner.
   - Click **Approve Bill** → click **Mark as Paid (UTR)** → select **NEFT**, enter UTR `HDFCN26331904812`, click **Confirm Paid**.
4. **`1:45 – 2:00` (Persistence Proof):** Hard-refresh the browser (`Ctrl+R` / `F5`) → show **`CL-1008`** remains **Paid**, **Production Cloud Hosting**, UTR `HDFCN26331904812`, and full `bill_audit_logs` timeline (`claude_mcp` created → `finance_admin` updated → approved → paid).

---

## 3. Manual Recovery Procedure (If Initial Live Call Fails)

- **If Neon cold-starts (>2s) or Claude times out:** Say *"Retrying after database wake-up"* and ask Claude *"Please retry `create_bill` for invoice MC/2026-27/0418."*
- **If `DuplicateInvoiceError` triggers from an earlier test run:** Change the invoice number in the prompt to `MC/2026-27/0419` and submit again.
- **If Claude Free rate-limits or connector drops:** Open ClearLedger → click **+ New Bill** to demonstrate the identical PostgreSQL persistence & human approval workflow, and inspect `CL-1008` / `CL-1004` audit logs.
