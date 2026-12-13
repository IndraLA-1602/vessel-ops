import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getDb, listMasterVessels } from "@/lib/db";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || "";
  const limit = Math.min(1000, Math.max(10, Number(searchParams.get("limit")) || 600));

  const vessels = listMasterVessels(q, limit);
  const db = getDb();
  const total = (db.prepare("SELECT COUNT(*) as c FROM master_vessels").get() as { c: number }).c;
  return NextResponse.json({ vessels, total });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const name = String(body.name || "").trim().toUpperCase();
    if (!name) {
      return NextResponse.json({ error: "Nama kapal wajib diisi." }, { status: 400 });
    }
    const db = getDb();
    const info = db
      .prepare(
        `INSERT INTO master_vessels (name, shipping_line, shipping_agent, loa, gt, berth_side, start_kade)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        name,
        String(body.shipping_line || "").trim().toUpperCase(),
        String(body.shipping_agent || "").trim().toUpperCase(),
        Number(body.loa) || 0,
        Number(body.gt) || 0,
        String(body.berth_side || "").trim().toUpperCase(),
        Number(body.start_kade) || 0
      );
    const created = db
      .prepare("SELECT * FROM master_vessels WHERE id = ?")
      .get(info.lastInsertRowid);
    return NextResponse.json({ vessel: created }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error && err.message.includes("UNIQUE")
      ? "Nama kapal sudah terdaftar di Master Kapal."
      : "Gagal menambah Master Kapal.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAuth(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const id = Number(body.id);
    const name = String(body.name || "").trim().toUpperCase();
    if (!id || !name) {
      return NextResponse.json({ error: "ID dan Nama kapal wajib diisi." }, { status: 400 });
    }
    const db = getDb();
    db.prepare(
      `UPDATE master_vessels
       SET name=?, shipping_line=?, shipping_agent=?, loa=?, gt=?, berth_side=?, start_kade=?, updated_at=datetime('now')
       WHERE id=?`
    ).run(
      name,
      String(body.shipping_line || "").trim().toUpperCase(),
      String(body.shipping_agent || "").trim().toUpperCase(),
      Number(body.loa) || 0,
      Number(body.gt) || 0,
      String(body.berth_side || "").trim().toUpperCase(),
      Number(body.start_kade) || 0,
      id
    );
    const updated = db.prepare("SELECT * FROM master_vessels WHERE id = ?").get(id);
    return NextResponse.json({ vessel: updated });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui Master Kapal." }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(["admin"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });

  const db = getDb();
  db.prepare("DELETE FROM master_vessels WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
