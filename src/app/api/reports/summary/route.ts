import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { buildMonthlyReport } from "@/lib/reports";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const year = Number(searchParams.get("year")) || 2026;
  const month = Number(searchParams.get("month")) || 11;

  const report = buildMonthlyReport(year, month);
  return NextResponse.json(report);
}
