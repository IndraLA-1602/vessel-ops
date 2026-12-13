import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getDb, getMasterReferenceMaps } from "@/lib/db";

export async function GET() {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const db = getDb();
  const { activities, groups, statuses } = getMasterReferenceMaps(db);
  return NextResponse.json({ activities, groups, statuses });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const db = getDb();
    const entity = String(body.entity || "");

    if (entity === "activity") {
      const name = String(body.name || "").trim().toUpperCase();
      if (!name) return NextResponse.json({ error: "Nama aktivitas wajib diisi." }, { status: 400 });
      const type = String(body.type || "IT").toUpperCase();
      const counted = body.counted ? 1 : 0;
      db.prepare("INSERT INTO master_activities (name, type, counted) VALUES (?, ?, ?)").run(
        name,
        type,
        counted
      );
    } else if (entity === "status") {
      const category = body.category === "TOLAK" ? "TOLAK" : "SANDAR";
      const name = String(body.name || "").trim().toUpperCase();
      if (!name) return NextResponse.json({ error: "Nama status wajib diisi." }, { status: 400 });
      db.prepare(
        "INSERT INTO master_statuses (category, name, sort_order) VALUES (?, ?, 99)"
      ).run(category, name);
    } else if (entity === "group") {
      const shipping_line = String(body.shipping_line || "").trim().toUpperCase();
      const flag_group = String(body.flag_group || "OTHERS").trim().toUpperCase();
      const ksop_target = Number(body.ksop_target) || 140;
      if (!shipping_line) {
        return NextResponse.json({ error: "Nama pelayaran wajib diisi." }, { status: 400 });
      }
      db.prepare(
        "INSERT INTO shipping_line_groups (shipping_line, flag_group, ksop_target) VALUES (?, ?, ?)"
      ).run(shipping_line, flag_group, ksop_target);
    } else {
      return NextResponse.json({ error: "Tipe referensi tidak dikenali." }, { status: 400 });
    }

    const { activities, groups, statuses } = getMasterReferenceMaps(db);
    return NextResponse.json({ activities, groups, statuses }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Data sudah ada atau tidak valid." }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAuth(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const db = getDb();
    const entity = String(body.entity || "");
    const id = Number(body.id);

    if (entity === "activity") {
      db.prepare("UPDATE master_activities SET name=?, type=?, counted=? WHERE id=?").run(
        String(body.name || "").trim().toUpperCase(),
        String(body.type || "OPERATION").toUpperCase(),
        body.counted ? 1 : 0,
        id
      );
    } else if (entity === "group") {
      db.prepare(
        "UPDATE shipping_line_groups SET shipping_line=?, flag_group=?, ksop_target=? WHERE id=?"
      ).run(
        String(body.shipping_line || "").trim().toUpperCase(),
        String(body.flag_group || "OTHERS").trim().toUpperCase(),
        Number(body.ksop_target) || 140,
        id
      );
    } else {
      return NextResponse.json({ error: "Tipe update tidak didukung." }, { status: 400 });
    }

    const { activities, groups, statuses } = getMasterReferenceMaps(db);
    return NextResponse.json({ activities, groups, statuses });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui referensi." }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(["admin"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const entity = searchParams.get("entity");
  const id = Number(searchParams.get("id"));
  const db = getDb();

  if (entity === "activity") {
    db.prepare("DELETE FROM master_activities WHERE id = ?").run(id);
  } else if (entity === "status") {
    db.prepare("DELETE FROM master_statuses WHERE id = ?").run(id);
  } else if (entity === "group") {
    db.prepare("DELETE FROM shipping_line_groups WHERE id = ?").run(id);
  } else {
    return NextResponse.json({ error: "Tipe hapus tidak valid." }, { status: 400 });
  }

  const { activities, groups, statuses } = getMasterReferenceMaps(db);
  return NextResponse.json({ activities, groups, statuses });
}
