import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { createPptDraft, listPptDrafts, upsertAutosavePptDraft } from "@/lib/db";
import { PptDraftPayload } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const yearParam = searchParams.get("year");
  const monthParam = searchParams.get("month");
  const year = yearParam && yearParam !== "all" ? Number(yearParam) : undefined;
  const month = monthParam && monthParam !== "all" ? Number(monthParam) : undefined;

  const items = listPptDrafts(year, month);
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  try {
    const body = (await req.json()) as {
      name?: string;
      period_year?: number;
      period_month?: number;
      shipping_line?: string;
      theme_id?: string;
      slide_count?: number;
      is_autosave?: boolean;
      payload?: PptDraftPayload;
    };

    const period_year = Number(body.period_year) || 2026;
    const period_month = Number(body.period_month) || 11;
    const shipping_line = String(body.shipping_line || body.payload?.lineGroup || "NYK LINE");
    const theme_id = String(body.theme_id || body.payload?.themeId || "ocean");
    const slide_count = Number(body.slide_count) || 10;
    const payload = body.payload || ({} as PptDraftPayload);

    if (body.is_autosave) {
      const item = upsertAutosavePptDraft({
        period_year,
        period_month,
        shipping_line,
        theme_id,
        slide_count,
        payload,
      });
      return NextResponse.json({ item });
    }

    const name = body.name?.trim() || `Draft ${shipping_line} (${period_month}/${period_year})`;
    const item = createPptDraft({
      name,
      period_year,
      period_month,
      shipping_line,
      theme_id,
      slide_count,
      payload,
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan draft PPT." },
      { status: 500 }
    );
  }
}
