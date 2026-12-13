import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  getDb,
  getVesselCallById,
  insertVesselCallTx,
  listAvailablePeriods,
  listVesselCallsWithKPI,
} from "@/lib/db";
import { VesselCallInput } from "@/lib/types";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const year = Number(searchParams.get("year")) || 2026;
  const month = Number(searchParams.get("month")) || 11;

  const vessels = listVesselCallsWithKPI(year, month);
  const periods = listAvailablePeriods();
  return NextResponse.json({ year, month, vessels, periods });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["admin", "operator"]);
  if ("error" in auth) return auth.error;

  try {
    const body = (await req.json()) as VesselCallInput;
    if (!body.vessel_name || !body.vessel_name.trim()) {
      return NextResponse.json({ error: "Nama kapal wajib diisi." }, { status: 400 });
    }

    const db = getDb();
    const createTx = db.transaction(() => {
      return insertVesselCallTx(db, body, auth.user.username);
    });
    const newId = createTx();
    const created = getVesselCallById(newId);
    return NextResponse.json({ vessel: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/vessels error:", err);
    return NextResponse.json({ error: "Gagal menyimpan data kapal." }, { status: 500 });
  }
}
