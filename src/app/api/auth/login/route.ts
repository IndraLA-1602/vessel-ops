import { NextRequest, NextResponse } from "next/server";
import { attachSessionCookie, verifyPassword } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { UserRole } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi." },
        { status: 400 }
      );
    }

    const db = getDb();
    const user = db
      .prepare("SELECT id, username, full_name, password_hash, role, active FROM users WHERE LOWER(username) = ?")
      .get(username) as
      | {
          id: number;
          username: string;
          full_name: string;
          password_hash: string;
          role: UserRole;
          active: number;
        }
      | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json(
        { error: "Username atau password tidak valid." },
        { status: 401 }
      );
    }

    if (user.active !== 1) {
      return NextResponse.json(
        { error: "Akun ini sedang dinonaktifkan oleh Admin." },
        { status: 403 }
      );
    }

    const sessionUser = {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      role: user.role,
    };

    const res = NextResponse.json({ user: sessionUser, token: "" });
    const token = attachSessionCookie(res, sessionUser);
    const out = NextResponse.json({ user: sessionUser, token });
    attachSessionCookie(out, sessionUser);
    return out;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Terjadi kesalahan saat login." }, { status: 500 });
  }
}
