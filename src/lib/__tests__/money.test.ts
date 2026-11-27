import { describe, expect, it } from "vitest";
import {
  addDaysISO,
  formatCurrency,
  formatDateIN,
  getIndianFinancialYear,
  isBillDueWithinDaysIST,
  isBillOverdueIST,
  minorToDecimalString,
  parseMajorToMinor,
} from "@/lib/money";

describe("money utilities (bigint minor units & Indian localization)", () => {
  it("parses major units to exact bigint paise without floating-point drift", () => {
    expect(parseMajorToMinor("0.10", "INR") + parseMajorToMinor("0.20", "INR")).toBe(30n);
    expect(parseMajorToMinor("₹1,00,000.00", "INR")).toBe(10000000n);
    expect(parseMajorToMinor(59000, "INR")).toBe(5900000n);
    expect(parseMajorToMinor("1250.5", "USD")).toBe(125050n);
    expect(() => parseMajorToMinor("10.123", "INR")).toThrow();
  });

  it("formats INR with en-IN grouping and preserves arbitrary bigint precision", () => {
    expect(formatCurrency(10000000n, "INR")).toBe("₹1,00,000.00");
    expect(formatCurrency(5900000n, "INR")).toBe("₹59,000.00");
    expect(formatCurrency(1234567890n, "INR")).toBe("₹1,23,45,678.90");
    expect(formatCurrency(125000n, "USD")).toBe("$1,250.00");
    // Beyond Number.MAX_SAFE_INTEGER (9007199254740991n)
    expect(minorToDecimalString(900719925474099312n, "INR")).toBe(
      "9007199254740993.12",
    );
    expect(formatCurrency(900719925474099312n, "INR")).toBe(
      "₹9,00,71,99,25,47,40,993.12",
    );
  });

  it("formats DD/MM/YYYY dates and April-March Indian Financial Years", () => {
    expect(formatDateIN("2026-11-20")).toBe("20/11/2026");
    expect(formatDateIN("2026-12-05")).toBe("05/12/2026");
    expect(getIndianFinancialYear("2026-03-31").label).toBe("FY 2025-26");
    expect(getIndianFinancialYear("2026-04-01").label).toBe("FY 2026-27");
    expect(getIndianFinancialYear("2026-11-27")).toEqual({
      label: "FY 2026-27",
      startYear: 2026,
      endYear: 2027,
      startDate: "2026-04-01",
      endDate: "2027-03-31",
    });
  });

  it("evaluates overdue and next-7-day payables accurately in IST", () => {
    const today = "2026-11-27";
    expect(addDaysISO(today, 7)).toBe("2026-12-04");
    expect(isBillOverdueIST("2026-11-26", "pending_review", today)).toBe(true);
    expect(isBillOverdueIST("2026-11-26", "paid", today)).toBe(false);
    expect(isBillOverdueIST("2026-11-27", "approved", today)).toBe(false);
    expect(isBillDueWithinDaysIST("2026-12-04", "approved", 7, today)).toBe(true);
    expect(isBillDueWithinDaysIST("2026-12-05", "approved", 7, today)).toBe(false);
  });
});
