import { NextResponse } from "next/server";
import { formatDateTimeIST, getIndianFinancialYear } from "@/lib/money";

export async function GET() {
  const now = new Date();
  const fy = getIndianFinancialYear(now);
  return NextResponse.json({
    ok: true,
    service: "clearledger",
    zeroAi: true,
    defaultCurrency: "INR",
    timezone: "Asia/Kolkata",
    financialYear: fy.label,
    timestampIST: formatDateTimeIST(now),
  });
}
