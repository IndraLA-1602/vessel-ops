import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { requireAuth } from "@/lib/auth";
import { getDb, insertVesselCallTx } from "@/lib/db";
import { MONTH_NAMES_ID, VesselActivityLog, VesselCallInput } from "@/lib/types";

function rawCellVal(cell: ExcelJS.Cell): unknown {
  const v = cell.value;
  if (v === null || v === undefined) return "";
  if (typeof v === "object") {
    if (v instanceof Date) return v;
    if ("result" in v && v.result !== undefined) return v.result;
    if ("richText" in v && Array.isArray(v.richText)) {
      return v.richText.map((r) => r.text).join("");
    }
    if ("text" in v && typeof v.text === "string") return v.text;
  }
  return v;
}

function cellStr(ws: ExcelJS.Worksheet, ref: string): string {
  const v = rawCellVal(ws.getCell(ref));
  if (v === null || v === undefined || v instanceof Date) return "";
  return String(v).trim();
}

function cellNum(ws: ExcelJS.Worksheet, ref: string): number {
  const v = rawCellVal(ws.getCell(ref));
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function toYMD(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (v instanceof Date && !isNaN(v.getTime())) {
    return `${v.getUTCFullYear()}-${String(v.getUTCMonth() + 1).padStart(2, "0")}-${String(v.getUTCDate()).padStart(2, "0")}`;
  }
  if (typeof v === "number" && v >= 20000 && v < 80000) {
    const d = new Date(Math.round((Math.floor(v) - 25569) * 86400000));
    if (!isNaN(d.getTime())) {
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
    }
  }
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/.exec(s);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

function toHM(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (v instanceof Date && !isNaN(v.getTime())) {
    return `${String(v.getUTCHours()).padStart(2, "0")}:${String(v.getUTCMinutes()).padStart(2, "0")}`;
  }
  if (typeof v === "number" && Number.isFinite(v)) {
    const frac = v >= 1 ? v - Math.floor(v) : Math.max(0, v);
    const mins = Math.round(frac * 1440) % 1440;
    return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
  }
  const m = /(\d{1,2}):(\d{2})/.exec(String(v).trim());
  if (m) return `${m[1].padStart(2, "0")}:${m[2]}`;
  return null;
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["admin", "operator"]);
  if ("error" in auth) return auth.error;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "File Excel (.xlsx) wajib diunggah." }, { status: 400 });
    }

    const mode = String(formData.get("mode") || "preview"); // preview | replace | merge
    const overrideYear = Number(formData.get("year")) || 0;
    const overrideMonth = Number(formData.get("month")) || 0;

    let detYear = overrideYear || 2026;
    let detMonth = overrideMonth || 11;
    const upName = (file.name || "").toUpperCase();
    MONTH_NAMES_ID.forEach((mName, idx) => {
      if (upName.includes(mName.toUpperCase()) && !overrideMonth) detMonth = idx + 1;
    });
    const ym = /(202[4-9]|203\d)/.exec(upName);
    if (ym && !overrideYear) detYear = Number(ym[1]);

    const arrBuf = await file.arrayBuffer();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(arrBuf);

    // Build status lookup from SUMMARY if present
    const statusMap = new Map<string, { ss: string; stl: string }>();
    const wsSum = wb.worksheets.find((w) => w.name.toUpperCase() === "SUMMARY");
    if (wsSum) {
      for (let r = 4; r <= 120; r++) {
        const vn = cellStr(wsSum, `B${r}`);
        const vy = cellStr(wsSum, `C${r}`);
        if (!vn || /^TOTAL|^AVERAGE/i.test(vn)) continue;
        const ss = cellStr(wsSum, `AH${r}`) || cellStr(wsSum, `AB${r}`);
        const stl = cellStr(wsSum, `AI${r}`) || cellStr(wsSum, `AC${r}`);
        statusMap.set(`${vn.toUpperCase()}|${vy.toUpperCase()}`, { ss, stl });
      }
    }

    const skipSet = new Set([
      "ACTIVITY+VESSEL", "ECL", "GLOVIS", "K LINE", "MOL", "NYK LINE", "WWO", "OTHERS", "GRAFIK", "PELAYARAN", "SUMMARY",
    ]);

    const parsed: VesselCallInput[] = [];
    let formatLabel = "Workbook Excel RENDAL (.xlsx)";

    for (const ws of wb.worksheets) {
      if (skipSet.has(ws.name.toUpperCase())) continue;
      const isOrig =
        cellStr(ws, "B4").toUpperCase().includes("RAPAT KOORDINASI") ||
        cellStr(ws, "C8").toUpperCase().includes("PELAYARAN");
      const isExported =
        cellStr(ws, "A2").toUpperCase().includes("RAPAT KOORDINASI") ||
        cellStr(ws, "B6").toUpperCase().includes("NAMA KAPAL");

      if (isOrig) {
        const vn = cellStr(ws, "AH9") || cellStr(ws, "K9");
        if (!vn || vn === "0") continue;
        const vy = cellStr(ws, "AP9") || cellStr(ws, "S9") || "";
        const atdD = toYMD(rawCellVal(ws.getCell("AH15"))) || toYMD(rawCellVal(ws.getCell("K15")));
        const atbD = toYMD(rawCellVal(ws.getCell("AH12"))) || toYMD(rawCellVal(ws.getCell("K12")));
        const refD = atdD || atbD || toYMD(rawCellVal(ws.getCell("Y6")));
        const vyYear = overrideYear || (refD ? Number(refD.slice(0, 4)) : detYear);
        const vyMonth = overrideMonth || (refD ? Number(refD.slice(5, 7)) : detMonth);

        const logs: VesselActivityLog[] = [];
        for (let r = 34; r <= 52; r++) {
          const act = cellStr(ws, `AK${r}`);
          if (!act || act === "#N/A") continue;
          const sd = toYMD(rawCellVal(ws.getCell(`Y${r}`))) || "";
          const st = toHM(rawCellVal(ws.getCell(`AB${r}`))) || "";
          const ed = toYMD(rawCellVal(ws.getCell(`AE${r}`))) || "";
          const et = toHM(rawCellVal(ws.getCell(`AH${r}`))) || "";
          if (sd || st || ed || et) {
            logs.push({ seq: logs.length + 1, start_date: sd, start_time: st, end_date: ed, end_time: et, activity_name: act });
          }
        }
        const stInfo = statusMap.get(`${vn.toUpperCase()}|${vy.toUpperCase()}`);
        parsed.push({
          period_year: vyYear,
          period_month: vyMonth,
          meeting_date: toYMD(rawCellVal(ws.getCell("B6"))) || refD,
          realization_date: toYMD(rawCellVal(ws.getCell("Y6"))) || refD,
          vessel_name: vn,
          voyage: vy,
          shipping_line: cellStr(ws, "AH8") || cellStr(ws, "K8") || "OTHERS",
          shipping_agent: cellStr(ws, "AN8") || cellStr(ws, "Q8"),
          loa: cellNum(ws, "AH10") || cellNum(ws, "K10"),
          gt: cellNum(ws, "AL10") || cellNum(ws, "O10"),
          eta_month_date: null, eta_month_time: null, eta_2w_date: null, eta_2w_time: null, eta_daily_date: null, eta_daily_time: null,
          eta_date: toYMD(rawCellVal(ws.getCell("K11"))), eta_time: toHM(rawCellVal(ws.getCell("Q11"))),
          etb_date: toYMD(rawCellVal(ws.getCell("K12"))), etb_time: toHM(rawCellVal(ws.getCell("Q12"))),
          ets_date: toYMD(rawCellVal(ws.getCell("K13"))), ets_time: toHM(rawCellVal(ws.getCell("Q13"))),
          etc_date: toYMD(rawCellVal(ws.getCell("K14"))), etc_time: toHM(rawCellVal(ws.getCell("Q14"))),
          etd_date: toYMD(rawCellVal(ws.getCell("K15"))), etd_time: toHM(rawCellVal(ws.getCell("Q15"))),
          rpkop_date: toYMD(rawCellVal(ws.getCell("K16"))), rpkop_time: toHM(rawCellVal(ws.getCell("Q16"))),
          ata_date: toYMD(rawCellVal(ws.getCell("AH11"))), ata_time: toHM(rawCellVal(ws.getCell("AN11"))),
          atb_date: atbD, atb_time: toHM(rawCellVal(ws.getCell("AN12"))),
          ats_date: toYMD(rawCellVal(ws.getCell("AH13"))), ats_time: toHM(rawCellVal(ws.getCell("AN13"))),
          atc_date: toYMD(rawCellVal(ws.getCell("AH14"))), atc_time: toHM(rawCellVal(ws.getCell("AN14"))),
          atd_date: atdD, atd_time: toHM(rawCellVal(ws.getCell("AN15"))),
          berth_name: cellStr(ws, "AH17") || cellStr(ws, "K17") || "TPT II",
          berth_side: cellStr(ws, "AK17") || cellStr(ws, "N17") || "KANAN",
          start_kade: cellNum(ws, "AN17") || cellNum(ws, "Q17"),
          end_kade: cellNum(ws, "AQ17") || cellNum(ws, "T17"),
          ex_vessel: cellStr(ws, "AH18") || cellStr(ws, "K18"),
          stevedoring: cellStr(ws, "AH57") || cellStr(ws, "K31"),
          gang_count: cellStr(ws, "AH58") || cellStr(ws, "K32") || "FULL GANG",
          equip_truck: cellStr(ws, "AA60") || cellStr(ws, "D34") || "0",
          equip_lowbed: cellStr(ws, "AF60") || cellStr(ws, "I34") || "0",
          equip_forklift: cellStr(ws, "AK60") || cellStr(ws, "N34") || "0",
          equip_tug_master: cellStr(ws, "AQ60") || cellStr(ws, "T34") || "",
          status_sandar: stInfo?.ss || "ON SCHEDULE",
          status_tolak: stInfo?.stl || "ON SCHEDULE",
          status_sandar_internal: "",
          remarks: "",
          port_origin: "",
          port_destination: "",
          plan_disc_cbu: cellNum(ws, "G22"), plan_load_cbu: cellNum(ws, "L22"),
          plan_disc_truck: cellNum(ws, "G23"), plan_load_truck: cellNum(ws, "L23"),
          plan_disc_hh: cellNum(ws, "G24"), plan_load_hh: cellNum(ws, "L24"),
          plan_disc_part: cellNum(ws, "G25"), plan_load_part: cellNum(ws, "L25"),
          plan_disc_unitized: cellNum(ws, "G26"), plan_load_unitized: cellNum(ws, "L26"),
          plan_disc_motor: cellNum(ws, "G27"), plan_load_motor: cellNum(ws, "L27"),
          plan_disc_maffi: cellNum(ws, "G28"), plan_load_maffi: cellNum(ws, "L28"),
          act_disc_cbu: cellNum(ws, "AD22"), act_load_cbu: cellNum(ws, "AI22"),
          act_disc_truck: cellNum(ws, "AD23"), act_load_truck: cellNum(ws, "AI23"),
          act_disc_hh: cellNum(ws, "AD24"), act_load_hh: cellNum(ws, "AI24"),
          act_disc_part: cellNum(ws, "AD25"), act_load_part: cellNum(ws, "AI25"),
          act_disc_unitized: cellNum(ws, "AD26"), act_load_unitized: cellNum(ws, "AI26"),
          act_disc_motor: cellNum(ws, "AD27"), act_load_motor: cellNum(ws, "AI27"),
          act_disc_maffi: cellNum(ws, "AD28"), act_load_maffi: cellNum(ws, "AI28"),
          activities: logs,
          documents: [],
        });
      } else if (isExported) {
        formatLabel = "Workbook Export RENDAL Vessel Ops (.xlsx)";
        const vn = cellStr(ws, "C6");
        if (!vn) continue;
        const vy = cellStr(ws, "E6");
        const atdD = toYMD(rawCellVal(ws.getCell("I12"))) || toYMD(rawCellVal(ws.getCell("C12")));
        const atbD = toYMD(rawCellVal(ws.getCell("I9"))) || toYMD(rawCellVal(ws.getCell("C9")));
        const refD = atdD || atbD || toYMD(rawCellVal(ws.getCell("I3")));
        const vyYear = overrideYear || (refD ? Number(refD.slice(0, 4)) : detYear);
        const vyMonth = overrideMonth || (refD ? Number(refD.slice(5, 7)) : detMonth);
        const berthParts = cellStr(ws, "C13").split("/").map((x) => x.trim());
        const kadeParts = cellStr(ws, "E13").split("-").map((x) => Number(x.trim()) || 0);
        const logs: VesselActivityLog[] = [];
        for (let r = 28; r <= 60; r++) {
          const act = cellStr(ws, `E${r}`);
          if (!act) continue;
          logs.push({
            seq: logs.length + 1,
            start_date: toYMD(rawCellVal(ws.getCell(`A${r}`))) || "",
            start_time: toHM(rawCellVal(ws.getCell(`B${r}`))) || "",
            end_date: toYMD(rawCellVal(ws.getCell(`C${r}`))) || "",
            end_time: toHM(rawCellVal(ws.getCell(`D${r}`))) || "",
            activity_name: act,
          });
        }
        parsed.push({
          period_year: vyYear, period_month: vyMonth,
          meeting_date: toYMD(rawCellVal(ws.getCell("C3"))) || refD,
          realization_date: toYMD(rawCellVal(ws.getCell("I3"))) || refD,
          vessel_name: vn, voyage: vy,
          shipping_line: cellStr(ws, "C5") || "OTHERS", shipping_agent: cellStr(ws, "E5"),
          loa: cellNum(ws, "C7"), gt: cellNum(ws, "E7"),
          eta_month_date: null, eta_month_time: null, eta_2w_date: null, eta_2w_time: null, eta_daily_date: null, eta_daily_time: null,
          eta_date: toYMD(rawCellVal(ws.getCell("C8"))), eta_time: toHM(rawCellVal(ws.getCell("E8"))),
          etb_date: toYMD(rawCellVal(ws.getCell("C9"))), etb_time: toHM(rawCellVal(ws.getCell("E9"))),
          ets_date: toYMD(rawCellVal(ws.getCell("C10"))), ets_time: toHM(rawCellVal(ws.getCell("E10"))),
          etc_date: toYMD(rawCellVal(ws.getCell("C11"))), etc_time: toHM(rawCellVal(ws.getCell("E11"))),
          etd_date: toYMD(rawCellVal(ws.getCell("C12"))), etd_time: toHM(rawCellVal(ws.getCell("E12"))),
          rpkop_date: null, rpkop_time: null,
          ata_date: toYMD(rawCellVal(ws.getCell("I8"))), ata_time: toHM(rawCellVal(ws.getCell("K8"))),
          atb_date: atbD, atb_time: toHM(rawCellVal(ws.getCell("K9"))),
          ats_date: toYMD(rawCellVal(ws.getCell("I10"))), ats_time: toHM(rawCellVal(ws.getCell("K10"))),
          atc_date: toYMD(rawCellVal(ws.getCell("I11"))), atc_time: toHM(rawCellVal(ws.getCell("K11"))),
          atd_date: atdD, atd_time: toHM(rawCellVal(ws.getCell("K12"))),
          berth_name: berthParts[0] || "TPT II", berth_side: berthParts[1] || "KANAN",
          start_kade: kadeParts[0] || 0, end_kade: kadeParts[1] || cellNum(ws, "C7"),
          ex_vessel: cellStr(ws, "C14"), stevedoring: cellStr(ws, "I13"), gang_count: cellStr(ws, "K13") || "FULL GANG",
          equip_truck: "0", equip_lowbed: "0", equip_forklift: "0", equip_tug_master: "",
          status_sandar: cellStr(ws, "I14") || "ON SCHEDULE", status_tolak: cellStr(ws, "K14") || "ON SCHEDULE",
          status_sandar_internal: "", remarks: "", port_origin: "", port_destination: "",
          plan_disc_cbu: cellNum(ws, "C17"), plan_load_cbu: cellNum(ws, "E17"),
          plan_disc_truck: cellNum(ws, "C18"), plan_load_truck: cellNum(ws, "E18"),
          plan_disc_hh: cellNum(ws, "C19"), plan_load_hh: cellNum(ws, "E19"),
          plan_disc_part: cellNum(ws, "C20"), plan_load_part: cellNum(ws, "E20"),
          plan_disc_unitized: cellNum(ws, "C21"), plan_load_unitized: cellNum(ws, "E21"),
          plan_disc_motor: cellNum(ws, "C22"), plan_load_motor: cellNum(ws, "E22"),
          plan_disc_maffi: cellNum(ws, "C23"), plan_load_maffi: cellNum(ws, "E23"),
          act_disc_cbu: cellNum(ws, "I17"), act_load_cbu: cellNum(ws, "J17"),
          act_disc_truck: cellNum(ws, "I18"), act_load_truck: cellNum(ws, "J18"),
          act_disc_hh: cellNum(ws, "I19"), act_load_hh: cellNum(ws, "J19"),
          act_disc_part: cellNum(ws, "I20"), act_load_part: cellNum(ws, "J20"),
          act_disc_unitized: cellNum(ws, "I21"), act_load_unitized: cellNum(ws, "J21"),
          act_disc_motor: cellNum(ws, "I22"), act_load_motor: cellNum(ws, "J22"),
          act_disc_maffi: cellNum(ws, "I23"), act_load_maffi: cellNum(ws, "J23"),
          activities: logs, documents: [],
        });
      }
    }

    if (parsed.length === 0) {
      return NextResponse.json(
        { error: "Tidak ditemukan sheet kapal yang valid pada file Excel tersebut." },
        { status: 400 }
      );
    }

    const finalYear = overrideYear || parsed[0].period_year;
    const finalMonth = overrideMonth || parsed[0].period_month;

    if (mode === "preview") {
      return NextResponse.json({
        formatLabel,
        year: finalYear,
        month: finalMonth,
        count: parsed.length,
        vessels: parsed.map((v) => ({
          vessel_name: v.vessel_name,
          voyage: v.voyage,
          shipping_line: v.shipping_line,
          disc_total: v.act_disc_cbu + v.act_disc_truck + v.act_disc_hh + v.act_disc_part + v.act_disc_unitized + v.act_disc_motor + v.act_disc_maffi,
          load_total: v.act_load_cbu + v.act_load_truck + v.act_load_hh + v.act_load_part + v.act_load_unitized + v.act_load_motor + v.act_load_maffi,
          logs_count: v.activities?.length || 0,
        })),
      });
    }

    const db = getDb();
    const saveTx = db.transaction(() => {
      if (mode === "replace") {
        db.prepare("DELETE FROM vessel_calls WHERE period_year = ? AND period_month = ?").run(finalYear, finalMonth);
      }
      for (const v of parsed) {
        insertVesselCallTx(db, { ...v, period_year: finalYear, period_month: finalMonth }, auth.user.username);
      }
    });
    saveTx();

    return NextResponse.json({
      imported: parsed.length,
      year: finalYear,
      month: finalMonth,
      formatLabel,
    });
  } catch (err) {
    console.error("POST /api/import/excel error:", err);
    return NextResponse.json({ error: "Gagal membaca file Excel (.xlsx)." }, { status: 500 });
  }
}
