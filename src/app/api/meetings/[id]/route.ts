import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { deleteMeetingMinutes, getMeetingMinutesById, updateMeetingMinutes } from "@/lib/db";
import { MeetingMinutesInput } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const item = getMeetingMinutesById(Number(id));
  if (!item) return NextResponse.json({ error: "Notulensi tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ item });
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["admin", "operator"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const numId = Number(id);
  if (!numId) return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });

  try {
    const body = (await req.json()) as Partial<MeetingMinutesInput>;
    const updated = updateMeetingMinutes(numId, body);
    if (!updated) return NextResponse.json({ error: "Notulensi tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ item: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui notulensi." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["admin", "operator"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const numId = Number(id);
  if (!numId) return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  deleteMeetingMinutes(numId);
  return NextResponse.json({ ok: true });
}
