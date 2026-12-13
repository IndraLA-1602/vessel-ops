import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { deletePptDraft, getPptDraftById, updatePptDraft } from "@/lib/db";
import { PptDraftPayload } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const item = getPptDraftById(Number(id));
  if (!item) {
    return NextResponse.json({ error: "Draft PPT tidak ditemukan." }, { status: 404 });
  }
  return NextResponse.json({ item });
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  try {
    const body = (await req.json()) as {
      name?: string;
      period_year?: number;
      period_month?: number;
      shipping_line?: string;
      theme_id?: string;
      slide_count?: number;
      payload?: PptDraftPayload;
    };
    const updated = updatePptDraft(Number(id), body);
    if (!updated) {
      return NextResponse.json({ error: "Draft PPT tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ item: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui draft PPT." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  deletePptDraft(Number(id));
  return NextResponse.json({ ok: true });
}
