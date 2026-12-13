import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { deleteNearMiss, updateNearMiss } from "@/lib/db";
import type { NearMissInput } from "@/lib/types";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["admin", "operator"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const numId = Number(id);
  if (!Number.isFinite(numId)) {
    return NextResponse.json({ error: "ID tidak valid" }, { status: 400 });
  }

  const body = (await req.json()) as Partial<NearMissInput>;
  const updated = updateNearMiss(numId, body);
  if (!updated) return NextResponse.json({ error: "Data tidak ditemukan" }, { status: 404 });

  return NextResponse.json({ item: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["admin", "operator"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const numId = Number(id);
  if (!Number.isFinite(numId)) {
    return NextResponse.json({ error: "ID tidak valid" }, { status: 400 });
  }

  deleteNearMiss(numId);
  return NextResponse.json({ ok: true });
}
