import { NextRequest, NextResponse } from "next/server";
import { hashPassword, requireAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const auth = await requireAuth(["admin"]);
  if ("error" in auth) return auth.error;

  const db = getDb();
  const users = db
    .prepare("SELECT id, username, full_name, role, active, created_at FROM users ORDER BY id")
    .all();
  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const username = String(body.username || "").trim().toLowerCase();
    const full_name = String(body.full_name || "").trim();
    const password = String(body.password || "");
    const role = ["admin", "operator", "viewer"].includes(body.role) ? body.role : "viewer";

    if (!username || !full_name || password.length < 4) {
      return NextResponse.json(
        { error: "Username, nama lengkap, dan password (min. 4 karakter) wajib diisi." },
        { status: 400 }
      );
    }

    const db = getDb();
    db.prepare(
      "INSERT INTO users (username, full_name, password_hash, role, active) VALUES (?, ?, ?, ?, 1)"
    ).run(username, full_name, hashPassword(password), role);

    const users = db
      .prepare("SELECT id, username, full_name, role, active, created_at FROM users ORDER BY id")
      .all();
    return NextResponse.json({ users }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Username sudah dipakai." }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAuth(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const id = Number(body.id);
    const full_name = String(body.full_name || "").trim();
    const role = ["admin", "operator", "viewer"].includes(body.role) ? body.role : "viewer";
    const active = body.active ? 1 : 0;
    const password = String(body.password || "");

    const db = getDb();
    if (id === auth.user.id && (active === 0 || role !== "admin")) {
      return NextResponse.json(
        { error: "Tidak dapat menonaktifkan atau menurunkan role akun Anda sendiri." },
        { status: 400 }
      );
    }

    if (password.length >= 4) {
      db.prepare("UPDATE users SET full_name=?, role=?, active=?, password_hash=? WHERE id=?").run(
        full_name,
        role,
        active,
        hashPassword(password),
        id
      );
    } else {
      db.prepare("UPDATE users SET full_name=?, role=?, active=? WHERE id=?").run(
        full_name,
        role,
        active,
        id
      );
    }

    const users = db
      .prepare("SELECT id, username, full_name, role, active, created_at FROM users ORDER BY id")
      .all();
    return NextResponse.json({ users });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui pengguna." }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(["admin"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (id === auth.user.id) {
    return NextResponse.json(
      { error: "Tidak dapat menghapus akun Anda sendiri." },
      { status: 400 }
    );
  }
  const db = getDb();
  db.prepare("DELETE FROM users WHERE id = ?").run(id);
  const users = db
    .prepare("SELECT id, username, full_name, role, active, created_at FROM users ORDER BY id")
    .all();
  return NextResponse.json({ users });
}
