import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { generateMonthlyExcelBuffer } from "@/lib/excel-export";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const year = Number(searchParams.get("year")) || 2026;
  const month = Number(searchParams.get("month")) || 11;

  try {
    const { buffer, filename } = await generateMonthlyExcelBuffer(year, month);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Excel export error:", err);
    return NextResponse.json(
      { error: "Gagal membuat file Excel laporan bulanan." },
      { status: 500 }
    );
  }
}
