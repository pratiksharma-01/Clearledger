import type { BillStatus } from "@/db/schema";

const CURRENCY_DECIMALS: Record<string, number> = {
  INR: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  SGD: 2,
  AED: 2,
  JPY: 0,
};

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
  SGD: "S$",
  AED: "AED ",
  JPY: "¥",
};

export function getCurrencyDecimals(currency: string): number {
  return CURRENCY_DECIMALS[currency.toUpperCase()] ?? 2;
}

export function getCurrencySymbol(currency: string): string {
  const code = currency.toUpperCase();
  return CURRENCY_SYMBOLS[code] ?? `${code} `;
}

/**
 * Parse a major-unit monetary value (string, finite number, or bigint major units)
 * into exact integer minor units (paise/cents) as bigint without floating-point drift.
 */
export function parseMajorToMinor(
  input: string | number | bigint,
  currency = "INR",
): bigint {
  const decimals = getCurrencyDecimals(currency);

  if (typeof input === "bigint") {
    return input * 10n ** BigInt(decimals);
  }

  let raw: string;
  if (typeof input === "number") {
    if (!Number.isFinite(input)) {
      throw new Error("Monetary amount must be a finite number.");
    }
    raw = input.toString();
  } else {
    raw = input;
  }

  const cleaned = raw
    .trim()
    .replace(/^[₹$€£¥]/, "")
    .replace(/^(INR|USD|EUR|GBP|SGD|AED|JPY)\s*/i, "")
    .replace(/,/g, "")
    .trim();

  if (!cleaned) {
    throw new Error("Monetary amount cannot be empty.");
  }

  const match = /^([+-])?(\d+)(?:\.(\d+))?$/.exec(cleaned);
  if (!match) {
    throw new Error(`Invalid monetary amount: "${raw}"`);
  }

  const sign = match[1] === "-" ? -1n : 1n;
  const intPart = match[2];
  const fracRaw = match[3] ?? "";

  if (fracRaw.length > decimals) {
    const trailing = fracRaw.slice(decimals);
    if (!/^0+$/.test(trailing)) {
      throw new Error(
        `Amount "${raw}" has more than ${decimals} decimal places for ${currency.toUpperCase()}.`,
      );
    }
  }

  const fracPadded = fracRaw.slice(0, decimals).padEnd(decimals, "0");
  const scale = 10n ** BigInt(decimals);
  const minor = BigInt(intPart) * scale + BigInt(fracPadded || "0");
  return minor * sign;
}

/**
 * Convert integer minor units (bigint paise/cents) to an exact plain decimal string
 * (e.g. 5000000n -> "50000.00") with zero floating-point conversion.
 */
export function minorToDecimalString(minor: bigint, currency = "INR"): string {
  const decimals = getCurrencyDecimals(currency);
  const negative = minor < 0n;
  const abs = negative ? -minor : minor;

  if (decimals === 0) {
    return `${negative ? "-" : ""}${abs.toString()}`;
  }

  const scale = 10n ** BigInt(decimals);
  const whole = abs / scale;
  const frac = (abs % scale).toString().padStart(decimals, "0");
  return `${negative ? "-" : ""}${whole.toString()}.${frac}`;
}

/**
 * Group integer digits using Indian 2,2,3 grouping (e.g. "100000" -> "1,00,000")
 * or standard 3-digit grouping for non-INR currencies, operating strictly on strings.
 */
export function groupIntegerDigits(digits: string, currency = "INR"): string {
  if (digits.length <= 3) return digits;

  if (currency.toUpperCase() === "INR") {
    const lastThree = digits.slice(-3);
    const rest = digits.slice(0, -3);
    const pairs: string[] = [];
    for (let i = rest.length; i > 0; i -= 2) {
      const start = Math.max(0, i - 2);
      pairs.unshift(rest.slice(start, i));
    }
    return `${pairs.join(",")},${lastThree}`;
  }

  const groups: string[] = [];
  for (let i = digits.length; i > 0; i -= 3) {
    const start = Math.max(0, i - 3);
    groups.unshift(digits.slice(start, i));
  }
  return groups.join(",");
}

/**
 * Format integer minor units into localized currency string (e.g. ₹1,00,000.00)
 * without converting bigint to IEEE-754 Number.
 */
export function formatCurrency(minor: bigint, currency = "INR"): string {
  const code = currency.toUpperCase();
  const decimals = getCurrencyDecimals(code);
  const symbol = getCurrencySymbol(code);
  const negative = minor < 0n;
  const abs = negative ? -minor : minor;

  const scale = 10n ** BigInt(decimals);
  const whole = abs / scale;
  const groupedWhole = groupIntegerDigits(whole.toString(), code);
  const prefix = negative ? `-${symbol}` : symbol;

  if (decimals === 0) {
    return `${prefix}${groupedWhole}`;
  }

  const frac = (abs % scale).toString().padStart(decimals, "0");
  return `${prefix}${groupedWhole}.${frac}`;
}

export function sumBigInts(values: readonly bigint[]): bigint {
  let acc = 0n;
  for (const val of values) {
    acc += val;
  }
  return acc;
}

const IST_TIMEZONE = "Asia/Kolkata";

/**
 * Format an ISO date string (YYYY-MM-DD) or Date as DD/MM/YYYY in Asia/Kolkata.
 */
export function formatDateIN(input: string | Date | null | undefined): string {
  if (!input) return "—";

  if (typeof input === "string") {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
    if (dateOnly) {
      return `${dateOnly[3]}/${dateOnly[2]}/${dateOnly[1]}`;
    }
  }

  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return "—";

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(date);

  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  return `${day}/${month}/${year}`;
}

/**
 * Format a timestamp in DD/MM/YYYY, HH:mm IST.
 */
export function formatDateTimeIST(input: string | Date | null | undefined): string {
  if (!input) return "—";
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return "—";

  const datePart = formatDateIN(date);
  const timePart = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);

  return `${datePart}, ${timePart} IST`;
}

/**
 * Return current YYYY-MM-DD calendar date in Asia/Kolkata.
 */
export function getTodayIST(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

/**
 * Pure calendar day arithmetic on YYYY-MM-DD strings (UTC noon avoids DST issues).
 */
export function addDaysISO(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    throw new Error(`Invalid ISO date: "${isoDate}"`);
  }
  const dt = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0),
  );
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/**
 * Compute Indian Financial Year (April 1 to March 31) for a date in IST.
 */
export function getIndianFinancialYear(input?: string | Date): {
  label: string;
  startYear: number;
  endYear: number;
  startDate: string;
  endDate: string;
} {
  let isoDate: string;
  if (!input) {
    isoDate = getTodayIST();
  } else if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    isoDate = input;
  } else {
    const dt = typeof input === "string" ? new Date(input) : input;
    isoDate = getTodayIST(dt);
  }

  const [yStr, mStr] = isoDate.split("-");
  const year = Number(yStr);
  const month = Number(mStr);
  const startYear = month >= 4 ? year : year - 1;
  const endYear = startYear + 1;
  const shortEnd = String(endYear).slice(-2);

  return {
    label: `FY ${startYear}-${shortEnd}`,
    startYear,
    endYear,
    startDate: `${startYear}-04-01`,
    endDate: `${endYear}-03-31`,
  };
}

/**
 * Parse strings like "FY 2026-27", "2026-27", or "2026" into April–March date bounds.
 */
export function parseFinancialYearRange(fyInput: string): {
  label: string;
  startDate: string;
  endDate: string;
} {
  const match = /^(?:FY\s*)?(\d{4})(?:-(\d{2}|\d{4}))?$/i.exec(fyInput.trim());
  if (!match) {
    throw new Error(
      `Invalid financialYear "${fyInput}". Expected format like "FY 2026-27" or "2026-27".`,
    );
  }
  const startYear = Number(match[1]);
  const endYear = startYear + 1;
  const shortEnd = String(endYear).slice(-2);
  return {
    label: `FY ${startYear}-${shortEnd}`,
    startDate: `${startYear}-04-01`,
    endDate: `${endYear}-03-31`,
  };
}

export function isBillOverdueIST(
  dueDate: string | null | undefined,
  status: BillStatus,
  todayIST = getTodayIST(),
): boolean {
  if (!dueDate) return false;
  if (status === "paid" || status === "rejected") return false;
  return dueDate < todayIST;
}

export function isBillDueWithinDaysIST(
  dueDate: string | null | undefined,
  status: BillStatus,
  days = 7,
  todayIST = getTodayIST(),
): boolean {
  if (!dueDate) return false;
  if (status === "paid" || status === "rejected") return false;
  const end = addDaysISO(todayIST, days);
  return dueDate >= todayIST && dueDate <= end;
}
