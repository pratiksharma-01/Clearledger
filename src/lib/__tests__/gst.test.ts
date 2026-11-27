import { describe, expect, it } from "vitest";
import { isValidGstinFormat, reconcileAndFlagBillGst } from "@/lib/gst";

describe("GST deterministic arithmetic & non-advisory flagging", () => {
  it("passes cleanly for reconciled synthetic Karnataka invoice", () => {
    const res = reconcileAndFlagBillGst({
      currency: "INR",
      vendorGstin: "29AABCM5678K1Z2",
      recipientGstin: "29AABCK1234F1Z5",
      placeOfSupply: "29-Karnataka",
      transactionContext: "domestic_b2b",
      dueDate: "2026-12-05",
      taxableAmountPaise: 5000000n,
      cgstPaise: 450000n,
      sgstPaise: 450000n,
      igstPaise: 0n,
      cessPaise: 0n,
      totalAmountPaise: 5900000n,
      lineItems: [
        {
          description: "Managed Kubernetes & Storage",
          hsnSac: "998315",
          taxableAmountPaise: 3500000n,
          cgstPaise: 315000n,
          sgstPaise: 315000n,
          igstPaise: 0n,
          cessPaise: 0n,
          totalAmountPaise: 4130000n,
        },
        {
          description: "CDN Bandwidth & Support",
          hsnSac: "998316",
          taxableAmountPaise: 1500000n,
          cgstPaise: 135000n,
          sgstPaise: 135000n,
          igstPaise: 0n,
          cessPaise: 0n,
          totalAmountPaise: 1770000n,
        },
      ],
    });

    expect(res.headerMatchesArithmetic).toBe(true);
    expect(res.lineItemsReconcile).toBe(true);
    expect(res.requiresHumanReview).toBe(false);
    expect(res.reviewFlags).toEqual([]);
  });

  it("does NOT infer GST tax applicability solely from vendor/recipient GSTIN state codes", () => {
    // Vendor is Maharashtra (27) and Recipient is Karnataka (29), yet CGST+SGST may legitimately apply
    // depending on Place of Supply (e.g. local hotel/event service in 27-Maharashtra).
    const res = reconcileAndFlagBillGst({
      currency: "INR",
      vendorGstin: "27AAACA1111B1Z9",
      recipientGstin: "29AABCK1234F1Z5",
      placeOfSupply: "27-Maharashtra",
      transactionContext: "domestic_b2b",
      dueDate: "2026-12-10",
      taxableAmountPaise: 1000000n,
      cgstPaise: 90000n,
      sgstPaise: 90000n,
      igstPaise: 0n,
      cessPaise: 0n,
      totalAmountPaise: 1180000n,
    });

    expect(res.requiresHumanReview).toBe(false);
  });

  it("flags header arithmetic mismatch, mixed CGST+IGST, malformed GSTIN, and missing context", () => {
    expect(isValidGstinFormat("29AABCM5678K1Z2")).toBe(true);
    expect(isValidGstinFormat("INVALID123")).toBe(false);

    const res = reconcileAndFlagBillGst({
      currency: "INR",
      vendorGstin: "BADGSTIN",
      recipientGstin: "29AABCK1234F1Z5",
      placeOfSupply: null,
      transactionContext: "unknown",
      dueDate: null,
      taxableAmountPaise: 1000000n,
      cgstPaise: 90000n,
      sgstPaise: 0n,
      igstPaise: 180000n,
      cessPaise: 0n,
      totalAmountPaise: 1180000n,
    });

    expect(res.headerMatchesArithmetic).toBe(false);
    expect(res.requiresHumanReview).toBe(true);
    expect(res.reviewFlags.length).toBeGreaterThanOrEqual(5);
  });
});
