import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getDb, getVesselCallById, replaceCallChildrenTx } from "@/lib/db";
import { sanitizeSheetName } from "@/lib/kpi";
import { VesselCallInput } from "@/lib/types";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "ID kapal tidak valid." }, { status: 400 });
  }

  const vessel = getVesselCallById(numId);
  if (!vessel) {
    return NextResponse.json({ error: "Data kapal tidak ditemukan." }, { status: 404 });
  }
  return NextResponse.json({ vessel });
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["admin", "operator"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "ID kapal tidak valid." }, { status: 400 });
  }

  try {
    const body = (await req.json()) as VesselCallInput;
    if (!body.vessel_name || !body.vessel_name.trim()) {
      return NextResponse.json({ error: "Nama kapal wajib diisi." }, { status: 400 });
    }

    const db = getDb();
    const exists = db.prepare("SELECT id FROM vessel_calls WHERE id = ?").get(numId);
    if (!exists) {
      return NextResponse.json({ error: "Data kapal tidak ditemukan." }, { status: 404 });
    }

    const sheetLabel = sanitizeSheetName(body.vessel_name, body.voyage || "");
    const endKade =
      body.end_kade && Number(body.end_kade) > 0
        ? Number(body.end_kade)
        : (Number(body.start_kade) || 0) + (Number(body.loa) || 0);

    const updateTx = db.transaction(() => {
      db.prepare(`
        UPDATE vessel_calls SET
          period_year=@period_year, period_month=@period_month, sheet_label=@sheet_label,
          meeting_date=@meeting_date, realization_date=@realization_date,
          vessel_name=@vessel_name, voyage=@voyage, shipping_line=@shipping_line,
          shipping_agent=@shipping_agent, loa=@loa, gt=@gt,
          eta_month_date=@eta_month_date, eta_month_time=@eta_month_time,
          eta_2w_date=@eta_2w_date, eta_2w_time=@eta_2w_time,
          eta_date=@eta_date, eta_time=@eta_time,
          eta_daily_date=@eta_daily_date, eta_daily_time=@eta_daily_time,
          etb_date=@etb_date, etb_time=@etb_time,
          ets_date=@ets_date, ets_time=@ets_time,
          etc_date=@etc_date, etc_time=@etc_time,
          etd_date=@etd_date, etd_time=@etd_time,
          rpkop_date=@rpkop_date, rpkop_time=@rpkop_time,
          ata_date=@ata_date, ata_time=@ata_time,
          atb_date=@atb_date, atb_time=@atb_time,
          ats_date=@ats_date, ats_time=@ats_time,
          atc_date=@atc_date, atc_time=@atc_time,
          atd_date=@atd_date, atd_time=@atd_time,
          berth_name=@berth_name, berth_side=@berth_side,
          start_kade=@start_kade, end_kade=@end_kade, ex_vessel=@ex_vessel,
          stevedoring=@stevedoring, gang_count=@gang_count,
          equip_truck=@equip_truck, equip_lowbed=@equip_lowbed,
          equip_forklift=@equip_forklift, equip_tug_master=@equip_tug_master,
          status_sandar=@status_sandar, status_tolak=@status_tolak,
          status_sandar_internal=@status_sandar_internal, remarks=@remarks,
          port_origin=@port_origin, port_destination=@port_destination,
          plan_disc_cbu=@plan_disc_cbu, plan_load_cbu=@plan_load_cbu,
          plan_disc_truck=@plan_disc_truck, plan_load_truck=@plan_load_truck,
          plan_disc_hh=@plan_disc_hh, plan_load_hh=@plan_load_hh,
          plan_disc_part=@plan_disc_part, plan_load_part=@plan_load_part,
          plan_disc_unitized=@plan_disc_unitized, plan_load_unitized=@plan_load_unitized,
          plan_disc_motor=@plan_disc_motor, plan_load_motor=@plan_load_motor,
          plan_disc_maffi=@plan_disc_maffi, plan_load_maffi=@plan_load_maffi,
          act_disc_cbu=@act_disc_cbu, act_load_cbu=@act_load_cbu,
          act_disc_truck=@act_disc_truck, act_load_truck=@act_load_truck,
          act_disc_hh=@act_disc_hh, act_load_hh=@act_load_hh,
          act_disc_part=@act_disc_part, act_load_part=@act_load_part,
          act_disc_unitized=@act_disc_unitized, act_load_unitized=@act_load_unitized,
          act_disc_motor=@act_disc_motor, act_load_motor=@act_load_motor,
          act_disc_maffi=@act_disc_maffi, act_load_maffi=@act_load_maffi,
          updated_at=datetime('now')
        WHERE id=@id
      `).run({
        id: numId,
        period_year: Number(body.period_year) || 2026,
        period_month: Number(body.period_month) || 11,
        sheet_label: sheetLabel,
        meeting_date: body.meeting_date || null,
        realization_date: body.realization_date || body.atd_date || null,
        vessel_name: body.vessel_name.trim(),
        voyage: (body.voyage || "").trim(),
        shipping_line: (body.shipping_line || "").trim(),
        shipping_agent: (body.shipping_agent || "").trim(),
        loa: Number(body.loa) || 0,
        gt: Number(body.gt) || 0,
        eta_month_date: body.eta_month_date || null,
        eta_month_time: body.eta_month_time || null,
        eta_2w_date: body.eta_2w_date || null,
        eta_2w_time: body.eta_2w_time || null,
        eta_date: body.eta_date || null,
        eta_time: body.eta_time || null,
        eta_daily_date: body.eta_daily_date || null,
        eta_daily_time: body.eta_daily_time || null,
        etb_date: body.etb_date || null,
        etb_time: body.etb_time || null,
        ets_date: body.ets_date || null,
        ets_time: body.ets_time || null,
        etc_date: body.etc_date || null,
        etc_time: body.etc_time || null,
        etd_date: body.etd_date || null,
        etd_time: body.etd_time || null,
        rpkop_date: body.rpkop_date || null,
        rpkop_time: body.rpkop_time || null,
        ata_date: body.ata_date || null,
        ata_time: body.ata_time || null,
        atb_date: body.atb_date || null,
        atb_time: body.atb_time || null,
        ats_date: body.ats_date || null,
        ats_time: body.ats_time || null,
        atc_date: body.atc_date || null,
        atc_time: body.atc_time || null,
        atd_date: body.atd_date || null,
        atd_time: body.atd_time || null,
        berth_name: body.berth_name || "",
        berth_side: body.berth_side || "",
        start_kade: Number(body.start_kade) || 0,
        end_kade: endKade,
        ex_vessel: body.ex_vessel || "",
        stevedoring: body.stevedoring || "",
        gang_count: body.gang_count || "",
        equip_truck: String(body.equip_truck ?? "0"),
        equip_lowbed: String(body.equip_lowbed ?? "0"),
        equip_forklift: String(body.equip_forklift ?? "0"),
        equip_tug_master: String(body.equip_tug_master ?? ""),
        status_sandar: body.status_sandar || "ON SCHEDULE",
        status_tolak: body.status_tolak || "ON SCHEDULE",
        status_sandar_internal: body.status_sandar_internal || "",
        remarks: body.remarks || "",
        port_origin: body.port_origin || "",
        port_destination: body.port_destination || "",
        plan_disc_cbu: Number(body.plan_disc_cbu) || 0,
        plan_load_cbu: Number(body.plan_load_cbu) || 0,
        plan_disc_truck: Number(body.plan_disc_truck) || 0,
        plan_load_truck: Number(body.plan_load_truck) || 0,
        plan_disc_hh: Number(body.plan_disc_hh) || 0,
        plan_load_hh: Number(body.plan_load_hh) || 0,
        plan_disc_part: Number(body.plan_disc_part) || 0,
        plan_load_part: Number(body.plan_load_part) || 0,
        plan_disc_unitized: Number(body.plan_disc_unitized) || 0,
        plan_load_unitized: Number(body.plan_load_unitized) || 0,
        plan_disc_motor: Number(body.plan_disc_motor) || 0,
        plan_load_motor: Number(body.plan_load_motor) || 0,
        plan_disc_maffi: Number(body.plan_disc_maffi) || 0,
        plan_load_maffi: Number(body.plan_load_maffi) || 0,
        act_disc_cbu: Number(body.act_disc_cbu) || 0,
        act_load_cbu: Number(body.act_load_cbu) || 0,
        act_disc_truck: Number(body.act_disc_truck) || 0,
        act_load_truck: Number(body.act_load_truck) || 0,
        act_disc_hh: Number(body.act_disc_hh) || 0,
        act_load_hh: Number(body.act_load_hh) || 0,
        act_disc_part: Number(body.act_disc_part) || 0,
        act_load_part: Number(body.act_load_part) || 0,
        act_disc_unitized: Number(body.act_disc_unitized) || 0,
        act_load_unitized: Number(body.act_load_unitized) || 0,
        act_disc_motor: Number(body.act_disc_motor) || 0,
        act_load_motor: Number(body.act_load_motor) || 0,
        act_disc_maffi: Number(body.act_disc_maffi) || 0,
        act_load_maffi: Number(body.act_load_maffi) || 0,
      });

      replaceCallChildrenTx(db, numId, body.activities || [], body.documents || []);
    });

    updateTx();
    const updated = getVesselCallById(numId);
    return NextResponse.json({ vessel: updated });
  } catch (err) {
    console.error("PUT /api/vessels/[id] error:", err);
    return NextResponse.json({ error: "Gagal memperbarui data kapal." }, { status: 500 });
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
  const db = getDb();
  const info = db.prepare("DELETE FROM vessel_calls WHERE id = ?").run(numId);
  if (info.changes === 0) {
    return NextResponse.json({ error: "Data kapal tidak ditemukan." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
