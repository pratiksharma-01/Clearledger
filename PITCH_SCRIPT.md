# ClearLedger — Five-Minute Founder Pitch Script

**Total Target Runtime:** **4 minutes 50 seconds** (strictly under the 5:00 ceiling; leave ~10s margin).  
*(Replace bracketed `[PLACEHOLDERS]` with your genuine background before recording. Do not invent traction, users, revenue, or unverified market stats.)*

---

## Part 1: Who You Are (`0:00 – 0:45`, 45 seconds)

**Screen:** Founder camera or clean title slide (`ClearLedger — India-First AP Hub`).  
**Spoken Script:**
> "Hi Volopay team, I’m **[YOUR FULL NAME]**, based in **[YOUR CITY, INDIA]**. My background is in **[YOUR REAL EDUCATION / DEGREE / ROLE — e.g., software engineering / product building / finance operations]**, and I’ve spent **[X YEARS]** building **[TYPE OF SYSTEMS OR PROJECTS YOU GENUINELY BUILT]**.
>
> What drew me to this assignment is how closely it mirrors real Indian SME software economics: small Indian businesses want automation for vendor bills, yet most AI SaaS products charge heavy monthly markups just to pay OpenAI or Anthropic on every invoice. So I built **ClearLedger** — an India-first Accounts Payable and vendor bill approval hub that runs on the customer’s own Claude account via MCP, with zero AI inside our application."

---

## Part 2: Your Best Work (`0:45 – 1:15`, 30 seconds)

**Screen:** Quick flash of test/verification summary (`21/21` automated tests, `bigint` precision, zero-AI audit, remote MCP v2 endpoint).  
**Spoken Script:**
> "What I executed best here is engineering reliability and strict financial precision with zero AI dependencies. Every rupee and paisa is stored as PostgreSQL `bigint` minor units so JavaScript floating-point errors can never happen. Our remote Streamable HTTP MCP v2 server enforces role-based boundaries: Claude MCP can log bills and notes, while only authorised humans can approve, reject, or record a UTR payment. And every component is verified by 21 automated tests, an independent MCP v2 client suite, and a zero-AI source audit."

---

## Part 3: Why This Business Will Win (`1:15 – 2:15`, 60 seconds)

**Screen:** ClearLedger architecture diagram / KPI overview slide (`Claude reads -> MCP -> ClearLedger controls & persists`).  
**Spoken Script:**
> "ClearLedger serves Indian MSMEs, startups, and agencies with 5 to 50 employees processing 15 to 300 vendor bills a month. Every week, founders and finance leads receive messy vendor invoices across emails and PDFs—intra-state CGST and SGST bills, inter-state IGST bills, and foreign SaaS subscriptions. Today they manually type GSTINs, HSN/SAC codes, and due dates into spreadsheets, miss payment windows, or chase UTR numbers at month-end.
>
> With ClearLedger, the customer pastes any messy invoice into their own Claude account. Claude extracts the structured fields and pushes them via MCP.
>
> Why do customers still need ClearLedger tomorrow if Claude disappears? Because Claude is a chat window—it cannot stop duplicate invoice numbers, reconcile line-item arithmetic in `bigint` paise, flag suspicious tax splits for human review, enforce who can approve versus record an NEFT UTR, track overdue payables in IST, or export clean month-end CSVs for a Chartered Accountant."

---

## Part 4: Live Product Demo (`2:15 – 4:15`, 120 seconds maximum)

**Screen Sequence (Follow `DEMO_RUNBOOK.md`):**
1. **`2:15 – 2:55`:** Show fresh **Claude Free** web chat with `ClearLedger AP` custom connector enabled. Paste the synthetic `MeghCloud Infrastructure Services Pvt Ltd` (`MC/2026-27/0418`, `₹59,000.00`) prompt. Narrate:
   > "Here is a fresh Claude Free account connected to our live HTTPS `/api/mcp` endpoint. I paste a synthetic Bengaluru cloud vendor invoice for ₹50,000 plus ₹4,500 CGST and ₹4,500 SGST. Claude parses the invoice and invokes `create_bill`, returning `CL-1008` in Pending Review."
2. **`2:55 – 3:20`:** Switch to live **ClearLedger** web app (`Kaveri Digital Studio Pvt Ltd`, `FY 2026-27`). Click Refresh → point out `CL-1008` (`₹59,000.00`, `Claude MCP` badge) and updated KPI / GST cards. Narrate:
   > "Opening ClearLedger, `CL-1008` is immediately live in the AP queue with Indian rupee formatting, `DD/MM/YYYY` dates, and updated payables totals—no re-entry needed."
3. **`3:20 – 4:00`:** Open `CL-1008` → show SAC `998315`/`998316` line items & green deterministic math check → change Expense Category to `Production Cloud Hosting`, add Reviewer Notes, click **Save Changes** → click **Approve Bill** → click **Mark as Paid (UTR)**, pick **NEFT**, enter `HDFCN26331904812`, click **Confirm Paid**. Narrate:
   > "As Finance Admin, I edit the expense category, save my verification notes, approve the bill, and record the NEFT UTR reference."
4. **`4:00 – 4:15`:** Hard-refresh the browser (`Ctrl+R`) → show `Paid`, `Production Cloud Hosting`, UTR `HDFCN26331904812`, and the immutable audit log remain intact. Narrate:
   > "Refreshing the browser confirms every edit and the complete MCP-to-human audit trail persist in PostgreSQL."

---

## Part 5: The Money (`4:15 – 4:50`, 35–45 seconds)

**Screen:** Simple unit economics slide (`₹0 AI API Cost`, INR Tiers, 1-Yr & 3-Yr Estimates).  
**Spoken Script:**
> "Because ClearLedger contains zero AI, our AI API cost per customer is **₹0**. For this demonstration we run on ₹0 free tiers; at commercial launch on paid serverless hosting and Postgres, we estimate fixed baseline infrastructure around ₹2,000 to ₹3,500 per month plus small usage-based database scaling, keeping marginal cost per workspace minimal.
>
> We propose three INR tiers excluding GST: a free Starter tier for 15 bills a month, **Growth at ₹999 per month** for up to 150 bills, and **Business at ₹2,499 per month** for 500 bills and multi-currency tracking. We will acquire our first 100 Indian SMEs through Chartered Accountant partner referrals, startup communities, and MCP directory distribution. Under conservative assumptions—reaching 60 paying workspaces in Year 1 and 350 by Year 3 at a blended ₹1,199 monthly ARPU—ClearLedger reaches roughly ₹8.6 lakh ARR in Year 1 and ₹50 lakh ARR in Year 3 with over 85% estimated gross margins. Thank you."

---

## Final Pre-Recording Checklist

- [ ] Neon database warmed up (`GET /api/health` + dashboard loaded < 2 min before recording)
- [ ] Clean browser tabs: Tab 1 = Fresh Claude Free (`ClearLedger AP` enabled), Tab 2 = Live ClearLedger signed in as `Finance Admin`
- [ ] Invoice `MC/2026-27/0418` NOT yet created in DB before hitting Record
- [ ] Timer visible to keep total recording ≤ 4:55
