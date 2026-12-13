import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { requireAuth } from "@/lib/auth";
import { createNearMiss } from "@/lib/db";
import { MONTH_NAMES_ID, NearMissInput } from "@/lib/types";

function cellText(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object" && v !== null) {
    const o = v as Record<string, unknown>;
    if (Array.isArray(o.richText)) {
      return o.richText.map((r: { text?: string }) => r.text || "").join("").trim();
    }
    if ("result" in o) return cellText(o.result);
    if ("text" in o) return String(o.text || "").trim();
  }
  return String(v).trim();
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["admin", "operator"]);
  if ("error" in auth) return auth.error;

  const formData = await req.formData();
  const file = formData.get("file");
  const defaultYear = Number(formData.get("year") || 2026);
  const defaultMonth = Number(formData.get("month") || 11);

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File Excel (.xlsx) wajib diunggah." }, { status: 400 });
  }

  const buf = await file.arrayBuffer();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);

  const monthMap: Record<string, number> = {
    JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, MEI: 5, JUN: 6,
    JUL: 7, AUG: 8, AGU: 8, SEP: 9, OCT: 10, OKT: 10, NOV: 11, DEC: 12, DES: 12,
  };

  const imported: NearMissInput[] = [];

  for (const ws of wb.worksheets) {
    if (/by\s*whom|master|ref/i.test(ws.name)) continue;
    let curVessel = "";
    let curVoyage = "";
    let curPeriod = "";
    let curMonth = defaultMonth;
    let curYear = defaultYear;
    const shUp = ws.name.toUpperCase();
    for (const [k, mv] of Object.entries(monthMap)) {
      if (shUp.includes(k)) {
        curMonth = mv;
        break;
      }
    }

    ws.eachRow({ includeEmpty: false }, (row) => {
      const cVal = cellText(row.getCell(3).value);
      const dVal = cellText(row.getCell(4).value);
      const fVal = cellText(row.getCell(6).value);
      const gVal = cellText(row.getCell(7).value);
      const hVal = cellText(row.getCell(8).value);
      const iVal = cellText(row.getCell(9).value);

      if (/^MV\.|MT\.|KM\./i.test(cVal) && !dVal) {
        const vm = cVal.match(/^(MV\.[^V]+?)\s+V\.?\s*([^\s]+)(?:\s+ATB-ATD\s*[:\-]?\s*(.*))?$/i);
        if (vm) {
          curVessel = vm[1].trim().replace(/\s+/g, " ");
          curVoyage = vm[2].trim();
          curPeriod = (vm[3] || "").trim();
        } else {
          curVessel = cVal;
          curVoyage = "";
          curPeriod = "";
        }
        const ym = curPeriod.match(/(20\d{2})/);
        if (ym) curYear = Number(ym[1]);
        return;
      }

      if (/^L\s*\/\s*D$/i.test(cVal) || /^DESCRIPTION$/i.test(dVal)) return;
      if (!dVal || dVal.length < 4) return;

      const dm = curPeriod.match(/(\d{1,2})/);
      const repDay = dm ? String(Math.min(28, Math.max(1, Number(dm[1])))).padStart(2, "0") : "01";
      const repDate = `${curYear}-${String(curMonth).padStart(2, "0")}-${repDay}`;
      const cat = iVal || "Operational";

      imported.push({
        period_year: curYear,
        period_month: curMonth,
        code: `NM-${curYear}${String(curMonth).padStart(2, "0")}-${String(imported.length + 1).padStart(2, "0")}`,
        vessel_name: curVessel || "UNKNOWN VESSEL",
        voyage: curVoyage || "-",
        shipping_line: "NYK LINE",
        period_text: curPeriod || `${(MONTH_NAMES_ID[curMonth - 1] || "").toUpperCase()} ${curYear}`,
        reported_date: repDate,
        ld_area: cVal || "L/D",
        category: cat,
        by_whom: gVal || "IKT",
        found_by: hVal || "Port captain",
        description: dVal,
        comment: fVal || "",
        status: "OPEN",
        followup_stage: 1,
        constraint_note: "",
        ikt_division: /infra|yard|safety/i.test(cat)
          ? "Divisi Fasilitas & Pemeliharaan PT IKT Tbk"
          : "Divisi Operasi & HSSE PT IKT Tbk",
        ikt_pic: "Tim HSSE & RENDAL PT IKT Tbk",
        sla_date: repDate,
        closed_date: "",
        report_no: "",
        root_cause: "",
        corrective_action: "",
        preventive_action: "",
        before_photo: "",
        after_photo: "",
        timeline: [
          {
            dt: `${repDate} 09:00`,
            actor: hVal || "Shipping Line / Port Captain",
            status: "OPEN",
            note: dVal,
          },
        ],
      });
    });
  }

  if (imported.length === 0) {
    return NextResponse.json(
      { error: "Tidak ditemukan data Near-Miss yang valid pada file Excel ini." },
      { status: 400 }
    );
  }

  const saved = imported.map((item) => createNearMiss(item));
  return NextResponse.json({
    imported: saved.length,
    year: saved[0].period_year,
    month: saved[0].period_month,
    items: saved,
  });
}
