import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { createNearMiss, listNearMisses } from "@/lib/db";
import type { NearMissInput } from "@/lib/types";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const year = Number(searchParams.get("year") || 2026);
  const monthParam = searchParams.get("month");
  const month =
    !monthParam || monthParam === "all" || monthParam === "0"
      ? null
      : Number(monthParam);
  const items = listNearMisses(year, month);
  return NextResponse.json({ year, month: month ?? "all", items });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["admin", "operator"]);
  if ("error" in auth) return auth.error;

  const body = (await req.json()) as Partial<NearMissInput>;
  if (!body.vessel_name?.trim() || !body.description?.trim()) {
    return NextResponse.json(
      { error: "Nama kapal dan deskripsi temuan wajib diisi." },
      { status: 400 }
    );
  }

  const status = (body.status as NearMissInput["status"]) || "OPEN";
  const defaultStage = status === "CLOSED" ? 5 : status === "IN PROGRESS" ? 3 : 1;

  const record = createNearMiss({
    period_year: Number(body.period_year) || 2026,
    period_month: Number(body.period_month) || 11,
    code: body.code?.trim() || "",
    vessel_name: body.vessel_name.trim(),
    voyage: body.voyage?.trim() || "-",
    shipping_line: body.shipping_line?.trim() || "NYK LINE",
    period_text: body.period_text?.trim() || "",
    reported_date: body.reported_date || new Date().toISOString().slice(0, 10),
    ld_area: body.ld_area?.trim() || "L/D",
    category: body.category?.trim() || "Operational",
    by_whom: body.by_whom?.trim() || "IKT",
    found_by: body.found_by?.trim() || "Port captain",
    description: body.description.trim(),
    comment: body.comment?.trim() || "",
    status,
    followup_stage: Number(body.followup_stage) || defaultStage,
    constraint_note: body.constraint_note?.trim() || "",
    ikt_division: body.ikt_division?.trim() || "Divisi Operasi & HSSE PT IKT Tbk",
    ikt_pic: body.ikt_pic?.trim() || "Tim HSSE & RENDAL PT IKT Tbk",
    sla_date: body.sla_date || "",
    closed_date: body.closed_date || "",
    report_no: body.report_no?.trim() || "",
    root_cause: body.root_cause?.trim() || "",
    corrective_action: body.corrective_action?.trim() || "",
    preventive_action: body.preventive_action?.trim() || "",
    before_photo: body.before_photo || "",
    after_photo: body.after_photo || "",
    timeline: Array.isArray(body.timeline) ? body.timeline : [],
  });

  return NextResponse.json({ item: record }, { status: 201 });
}
