import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { generatePerformancePptxBuffer, PptxExportOptions } from "@/lib/pptx-export";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  try {
    const body = (await req.json()) as PptxExportOptions;
    const year = Number(body.year) || 2026;
    const month = Number(body.month) || 11;
    const shippingLineGroup = String(body.shippingLineGroup || "NYK LINE").trim();

    const { buffer, filename } = await generatePerformancePptxBuffer({
      ...body,
      year,
      month,
      shippingLineGroup,
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("PPTX export error:", err);
    return NextResponse.json(
      { error: "Gagal membuat file PowerPoint (.pptx)." },
      { status: 500 }
    );
  }
}
