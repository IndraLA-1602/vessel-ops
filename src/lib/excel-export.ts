import ExcelJS from "exceljs";
import { getDb, getMasterReferenceMaps } from "./db";
import { buildMonthlyReport } from "./reports";
import { MONTH_NAMES_ID, VesselCallWithKPI } from "./types";

const NAVY_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF0F2942" },
};
const SUBHEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF1E4976" },
};
const SOFT_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFF1F5F9" },
};
const TOTAL_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFE2E8F0" },
};
const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFCBD5E1" } },
  left: { style: "thin", color: { argb: "FFCBD5E1" } },
  bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
  right: { style: "thin", color: { argb: "FFCBD5E1" } },
};

function excelDateSerial(dateStr: string | null | undefined): Date | string {
  if (!dateStr) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (!m) return dateStr;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

function excelTimeFraction(timeStr: string | null | undefined): number | string {
  if (!timeStr) return "";
  const m = /^(\d{1,2}):(\d{2})/.exec(timeStr);
  if (!m) return timeStr;
  return (Number(m[1]) * 60 + Number(m[2])) / (24 * 60);
}

function uniqueSheetName(raw: string, used: Set<string>): string {
  const clean = raw.replace(/[:\\/?*\[\]]/g, " ").replace(/\s+/g, " ").trim().slice(0, 31) || "KAPAL";
  if (!used.has(clean.toUpperCase())) {
    used.add(clean.toUpperCase());
    return clean;
  }
  for (let i = 2; i < 99; i++) {
    const suffix = ` (${i})`;
    const cand = clean.slice(0, 31 - suffix.length) + suffix;
    if (!used.has(cand.toUpperCase())) {
      used.add(cand.toUpperCase());
      return cand;
    }
  }
  return clean;
}

function quoteSheet(name: string): string {
  return `'${name.replace(/'/g, "''")}'`;
}

function styleHeaderRow(row: ExcelJS.Row, fill = NAVY_FILL) {
  row.eachCell((cell) => {
    cell.fill = fill;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10, name: "Calibri" };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = THIN_BORDER;
  });
}

export async function generateMonthlyExcelBuffer(
  year: number,
  month: number
): Promise<{ buffer: Buffer; filename: string }> {
  const db = getDb();
  const { activities, groups, statuses } = getMasterReferenceMaps(db);
  const report = buildMonthlyReport(year, month);
  const monthLabel = (MONTH_NAMES_ID[month - 1] || String(month)).toUpperCase();

  const wb = new ExcelJS.Workbook();
  wb.creator = "RENDAL Vessel Ops";
  wb.created = new Date();

  const usedNames = new Set<string>([
    "ACTIVITY+VESSEL",
    "GRAFIK",
    "PELAYARAN",
    "SUMMARY",
    "ECL",
    "GLOVIS",
    "K LINE",
    "MOL",
    "NYK LINE",
    "WWO",
    "OTHERS",
  ]);

  // Pre-assign unique sheet names for each realized vessel of the month
  const vesselSheetMap = new Map<number, string>();
  for (const v of report.vessels) {
    vesselSheetMap.set(v.id, uniqueSheetName(v.sheet_label || v.vessel_name, usedNames));
  }

  // 1. ACTIVITY+VESSEL
  const wsAV = wb.addWorksheet("ACTIVITY+VESSEL");
  wsAV.columns = [
    { width: 26 },
    { width: 12 },
    { width: 11 },
    { width: 3 },
    { width: 20 },
    { width: 30 },
    { width: 3 },
    { width: 18 },
    { width: 14 },
    { width: 12 },
  ];
  wsAV.addRow([
    "REMARKS",
    "TYPE",
    "COUNTED",
    "",
    "SANDAR",
    "TOLAK",
    "",
    "PELAYARAN",
    "FLAG",
    "TARGET KSOP",
  ]);
  styleHeaderRow(wsAV.getRow(1));

  const sandarList = statuses.filter((s) => s.category === "SANDAR");
  const tolakList = statuses.filter((s) => s.category === "TOLAK");
  const maxRefRows = Math.max(activities.length, sandarList.length, tolakList.length, groups.length);
  for (let i = 0; i < maxRefRows; i++) {
    const a = activities[i];
    const s = sandarList[i];
    const t = tolakList[i];
    const g = groups[i];
    const r = wsAV.addRow([
      a ? a.name : "",
      a ? a.type : "",
      a ? (a.counted ? "YES" : "NO") : "",
      "",
      s ? s.name : "",
      t ? t.name : "",
      "",
      g ? g.shipping_line : "",
      g ? g.flag_group : "",
      g ? g.ksop_target : "",
    ]);
    r.eachCell((c) => {
      c.border = THIN_BORDER;
      c.font = { size: 10, name: "Calibri" };
    });
  }
  const avLastRow = Math.max(2, activities.length + 1);

  // 2. GRAFIK (Executive Dashboard Tables)
  const wsGrafik = wb.addWorksheet("GRAFIK");
  wsGrafik.columns = [
    { width: 16 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
  ];
  wsGrafik.mergeCells("A1:J1");
  wsGrafik.getCell("A1").value = `DASHBOARD GRAFIK OPERASIONAL KAPAL — ${monthLabel} ${year}`;
  wsGrafik.getCell("A1").font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
  wsGrafik.getCell("A1").fill = NAVY_FILL;
  wsGrafik.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };
  wsGrafik.getRow(1).height = 28;

  wsGrafik.addRow([]);
  const gHdr = wsGrafik.addRow([
    "PELAYARAN",
    "VESSEL CALLS",
    "BONGKAR",
    "MUAT",
    "TOTAL UNIT",
    "AVG ET/BT",
    "AVG USH",
    "TARGET KSOP",
    "ON SCHEDULE",
    "DELAY ETA",
  ]);
  styleHeaderRow(gHdr, SUBHEADER_FILL);

  const gStartRow = 4;
  for (const grp of report.pelayaran) {
    const row = wsGrafik.addRow([
      grp.group,
      grp.totals.count,
      grp.totals.disc_total,
      grp.totals.load_total,
      { formula: `C${wsGrafik.rowCount + 1}+D${wsGrafik.rowCount + 1}`, result: grp.totals.grand_total },
      grp.averages.avg_et_bt,
      Number(grp.averages.avg_ush.toFixed(2)),
      grp.ksop_target,
      grp.sandar_counts["ON SCHEDULE"] || 0,
      grp.sandar_counts["DELAY ETA"] || 0,
    ]);
    row.getCell(6).numFmt = "0.0%";
    row.getCell(7).numFmt = "0.00";
    row.eachCell((c) => {
      c.border = THIN_BORDER;
      c.font = { size: 10, name: "Calibri" };
    });
  }
  const gEndRow = gStartRow + report.pelayaran.length - 1;
  const gTotRow = wsGrafik.addRow([
    "JUMLAH / RATA-RATA",
    { formula: `SUM(B${gStartRow}:B${gEndRow})`, result: report.summary_totals.count },
    { formula: `SUM(C${gStartRow}:C${gEndRow})`, result: report.summary_totals.disc_total },
    { formula: `SUM(D${gStartRow}:D${gEndRow})`, result: report.summary_totals.load_total },
    { formula: `SUM(E${gStartRow}:E${gEndRow})`, result: report.summary_totals.grand_total },
    report.summary_averages.avg_et_bt,
    Number(report.summary_averages.avg_ush.toFixed(2)),
    140,
    { formula: `SUM(I${gStartRow}:I${gEndRow})`, result: report.sandar_totals["ON SCHEDULE"] || 0 },
    { formula: `SUM(J${gStartRow}:J${gEndRow})`, result: report.sandar_totals["DELAY ETA"] || 0 },
  ]);
  gTotRow.getCell(6).numFmt = "0.0%";
  gTotRow.getCell(7).numFmt = "0.00";
  gTotRow.eachCell((c) => {
    c.fill = TOTAL_FILL;
    c.font = { bold: true, size: 10, name: "Calibri" };
    c.border = THIN_BORDER;
  });

  // Daily arrival distribution table
  wsGrafik.addRow([]);
  const dTitle = wsGrafik.addRow(["SEBARAN KEDATANGAN KAPAL HARIAN (TANGGAL 1 - " + report.days_in_month + ")"]);
  dTitle.getCell(1).font = { bold: true, size: 11, color: { argb: "FF0F2942" } };
  const dayHdrRow = wsGrafik.addRow([
    "PELAYARAN",
    ...Array.from({ length: report.days_in_month }, (_, i) => i + 1),
    "TOTAL",
  ]);
  styleHeaderRow(dayHdrRow, SUBHEADER_FILL);
  for (const grp of report.pelayaran) {
    const r = wsGrafik.addRow([grp.group, ...grp.daily_eta, grp.totals.count]);
    r.eachCell((c) => {
      c.border = THIN_BORDER;
      c.font = { size: 9, name: "Calibri" };
      c.alignment = { horizontal: "center" };
    });
    r.getCell(1).alignment = { horizontal: "left" };
  }
  const dTot = wsGrafik.addRow(["TOTAL HARIAN", ...report.daily_totals, report.summary_totals.count]);
  dTot.eachCell((c) => {
    c.fill = TOTAL_FILL;
    c.font = { bold: true, size: 9, name: "Calibri" };
    c.border = THIN_BORDER;
    c.alignment = { horizontal: "center" };
  });

  // 3. PELAYARAN (Grouped dynamically by Shipping Line)
  const wsPel = wb.addWorksheet("PELAYARAN");
  wsPel.columns = [
    { width: 5 },
    { width: 26 },
    { width: 12 },
    { width: 12 },
    { width: 11 },
    { width: 11 },
    { width: 11 },
    { width: 11 },
    { width: 11 },
    { width: 11 },
    { width: 11 },
    { width: 11 },
    { width: 16 },
    { width: 22 },
  ];
  wsPel.mergeCells("A1:N1");
  wsPel.getCell("A1").value = `REKAPITULASI PER PELAYARAN — ${monthLabel} ${year}`;
  wsPel.getCell("A1").fill = NAVY_FILL;
  wsPel.getCell("A1").font = { bold: true, size: 12, color: { argb: "FFFFFFFF" } };
  wsPel.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };
  wsPel.getRow(1).height = 26;

  for (const grp of report.pelayaran) {
    wsPel.addRow([]);
    const banner = wsPel.addRow([`PELAYARAN: ${grp.group} (${grp.vessels.length} Kapal)`]);
    banner.getCell(1).font = { bold: true, size: 11, color: { argb: "FF0F2942" } };
    const hdr = wsPel.addRow([
      "NO",
      "NAMA KAPAL",
      "VOYAGE",
      "LINE",
      "BONGKAR",
      "MUAT",
      "TOTAL",
      "BT (JAM)",
      "ET (JAM)",
      "NOT+IT (JAM)",
      "ET/BT",
      "USH",
      "STATUS SANDAR",
      "STATUS TOLAK",
    ]);
    styleHeaderRow(hdr, SUBHEADER_FILL);

    const startR = wsPel.rowCount + 1;
    if (grp.vessels.length === 0) {
      const emptyR = wsPel.addRow(["-", "Tidak ada realisasi kapal bulan ini", "", "", 0, 0, 0, 0, 0, 0, 0, 0, "-", "-"]);
      emptyR.eachCell((c) => {
        c.border = THIN_BORDER;
        c.font = { italic: true, size: 9, color: { argb: "FF64748B" } };
      });
    } else {
      grp.vessels.forEach((v, idx) => {
        const r = wsPel.addRow([
          idx + 1,
          v.vessel_name,
          v.voyage,
          v.shipping_line,
          v.kpi.act_disc_total,
          v.kpi.act_load_total,
          { formula: `E${wsPel.rowCount + 1}+F${wsPel.rowCount + 1}`, result: v.kpi.act_grand_total },
          Number((v.kpi.bt_minutes / 60).toFixed(2)),
          Number((v.kpi.et_minutes / 60).toFixed(2)),
          Number((v.kpi.not_it_minutes / 60).toFixed(2)),
          v.kpi.et_bt_ratio,
          Number(v.kpi.ush.toFixed(2)),
          v.status_sandar,
          v.status_tolak,
        ]);
        r.getCell(11).numFmt = "0.0%";
        r.getCell(12).numFmt = "0.00";
        r.eachCell((c) => {
          c.border = THIN_BORDER;
          c.font = { size: 10, name: "Calibri" };
        });
      });
      const endR = wsPel.rowCount;
      const totR = wsPel.addRow([
        "",
        "JUMLAH / RATA-RATA",
        "",
        "",
        { formula: `SUM(E${startR}:E${endR})`, result: grp.totals.disc_total },
        { formula: `SUM(F${startR}:F${endR})`, result: grp.totals.load_total },
        { formula: `SUM(G${startR}:G${endR})`, result: grp.totals.grand_total },
        { formula: `SUM(H${startR}:H${endR})`, result: Number((grp.totals.bt_minutes / 60).toFixed(2)) },
        { formula: `SUM(I${startR}:I${endR})`, result: Number((grp.totals.et_minutes / 60).toFixed(2)) },
        { formula: `SUM(J${startR}:J${endR})`, result: Number((grp.totals.not_it_minutes / 60).toFixed(2)) },
        { formula: `AVERAGE(K${startR}:K${endR})`, result: grp.averages.avg_et_bt },
        { formula: `AVERAGE(L${startR}:L${endR})`, result: Number(grp.averages.avg_ush.toFixed(2)) },
        `ON SCH: ${grp.sandar_counts["ON SCHEDULE"] || 0}`,
        `DELAY: ${grp.sandar_counts["DELAY ETA"] || 0}`,
      ]);
      totR.getCell(11).numFmt = "0.0%";
      totR.getCell(12).numFmt = "0.00";
      totR.eachCell((c) => {
        c.fill = TOTAL_FILL;
        c.font = { bold: true, size: 10, name: "Calibri" };
        c.border = THIN_BORDER;
      });
    }
  }

  // 4. SUMMARY (Dynamic N rows linked via real formulas to each vessel sheet! Includes all 7 cargo categories!)
  const wsSum = wb.addWorksheet("SUMMARY");
  const sumHeaders = [
    "NO",
    "VESSEL",
    "VOYAGE",
    "SHIPPING LINE",
    "SHIPPING AGENT",
    "LOA",
    "GT",
    "ETA TGL",
    "ETA JAM",
    "ETB TGL",
    "ETB JAM",
    "ETS TGL",
    "ETS JAM",
    "ETC TGL",
    "ETC JAM",
    "ETD TGL",
    "ETD JAM",
    "ATA TGL",
    "ATA JAM",
    "ATB TGL",
    "ATB JAM",
    "ATS TGL",
    "ATS JAM",
    "ATC TGL",
    "ATC JAM",
    "ATD TGL",
    "ATD JAM",
    "STATUS SANDAR",
    "STATUS TOLAK",
    // Bongkar (7 categories + Total) -> cols 30..37 (AD..AK)
    "B.CBU",
    "B.TRUK",
    "B.HH",
    "B.PART",
    "B.UNITIZED",
    "B.MOTOR",
    "B.MAFFI",
    "B.TOTAL",
    // Muat (7 categories + Total) -> cols 38..45 (AL..AS)
    "M.CBU",
    "M.TRUK",
    "M.HH",
    "M.PART",
    "M.UNITIZED",
    "M.MOTOR",
    "M.MAFFI",
    "M.TOTAL",
    // Total (7 categories + Grand Total) -> cols 46..53 (AT..BA)
    "T.CBU",
    "T.TRUK",
    "T.HH",
    "T.PART",
    "T.UNITIZED",
    "T.MOTOR",
    "T.MAFFI",
    "GRAND TOTAL",
    // KPI -> cols 54..59 (BB..BG)
    "BT",
    "ET",
    "NOT+IT",
    "ET/BT",
    "USH",
    "BOR",
    // Port
    "ORIGIN",
    "DESTINATION",
  ];
  wsSum.mergeCells(1, 1, 1, sumHeaders.length);
  wsSum.getCell("A1").value = `VESSEL SUMMARY — ${monthLabel} ${year} (${report.vessels.length} KAPAL REALISASI) | TOTAL HARI BULAN: ${report.days_in_month}`;
  wsSum.getCell("A1").fill = NAVY_FILL;
  wsSum.getCell("A1").font = { bold: true, size: 12, color: { argb: "FFFFFFFF" } };
  wsSum.getCell("A1").alignment = { horizontal: "left", vertical: "middle" };
  wsSum.getRow(1).height = 26;

  // Store days_in_month in cell BJ1 for BOR formula reference
  wsSum.getCell("BI2").value = "HARI BULAN";
  wsSum.getCell("BJ2").value = report.days_in_month;

  const sumHdrRow = wsSum.addRow(sumHeaders);
  styleHeaderRow(sumHdrRow, SUBHEADER_FILL);
  sumHdrRow.height = 28;

  wsSum.columns = sumHeaders.map((h, i) => ({
    width: i === 1 ? 26 : i === 3 || i === 4 ? 14 : i === 27 || i === 28 ? 20 : 11,
  }));

  const sumStartRow = 4;
  report.vessels.forEach((v, idx) => {
    const rNum = sumStartRow + idx;
    const sRef = quoteSheet(vesselSheetMap.get(v.id)!);

    const row = wsSum.addRow([
      idx + 1,
      { formula: `${sRef}!C6`, result: v.vessel_name },
      { formula: `${sRef}!E6`, result: v.voyage },
      { formula: `${sRef}!C5`, result: v.shipping_line },
      { formula: `${sRef}!E5`, result: v.shipping_agent },
      { formula: `${sRef}!C7`, result: v.loa },
      { formula: `${sRef}!E7`, result: v.gt },
      { formula: `${sRef}!C8`, result: excelDateSerial(v.eta_date) },
      { formula: `${sRef}!E8`, result: excelTimeFraction(v.eta_time) },
      { formula: `${sRef}!C9`, result: excelDateSerial(v.etb_date) },
      { formula: `${sRef}!E9`, result: excelTimeFraction(v.etb_time) },
      { formula: `${sRef}!C10`, result: excelDateSerial(v.ets_date) },
      { formula: `${sRef}!E10`, result: excelTimeFraction(v.ets_time) },
      { formula: `${sRef}!C11`, result: excelDateSerial(v.etc_date) },
      { formula: `${sRef}!E11`, result: excelTimeFraction(v.etc_time) },
      { formula: `${sRef}!C12`, result: excelDateSerial(v.etd_date) },
      { formula: `${sRef}!E12`, result: excelTimeFraction(v.etd_time) },
      { formula: `${sRef}!I8`, result: excelDateSerial(v.ata_date) },
      { formula: `${sRef}!K8`, result: excelTimeFraction(v.ata_time) },
      { formula: `${sRef}!I9`, result: excelDateSerial(v.atb_date) },
      { formula: `${sRef}!K9`, result: excelTimeFraction(v.atb_time) },
      { formula: `${sRef}!I10`, result: excelDateSerial(v.ats_date) },
      { formula: `${sRef}!K10`, result: excelTimeFraction(v.ats_time) },
      { formula: `${sRef}!I11`, result: excelDateSerial(v.atc_date) },
      { formula: `${sRef}!K11`, result: excelTimeFraction(v.atc_time) },
      { formula: `${sRef}!I12`, result: excelDateSerial(v.atd_date) },
      { formula: `${sRef}!K12`, result: excelTimeFraction(v.atd_time) },
      v.status_sandar,
      v.status_tolak,
      // Actual Bongkar 7 categories (vessel sheet cols I17..I23)
      { formula: `${sRef}!I17`, result: v.act_disc_cbu },
      { formula: `${sRef}!I18`, result: v.act_disc_truck },
      { formula: `${sRef}!I19`, result: v.act_disc_hh },
      { formula: `${sRef}!I20`, result: v.act_disc_part },
      { formula: `${sRef}!I21`, result: v.act_disc_unitized },
      { formula: `${sRef}!I22`, result: v.act_disc_motor },
      { formula: `${sRef}!I23`, result: v.act_disc_maffi },
      { formula: `SUM(AD${rNum}:AJ${rNum})`, result: v.kpi.act_disc_total },
      // Actual Muat 7 categories (vessel sheet cols J17..J23)
      { formula: `${sRef}!J17`, result: v.act_load_cbu },
      { formula: `${sRef}!J18`, result: v.act_load_truck },
      { formula: `${sRef}!J19`, result: v.act_load_hh },
      { formula: `${sRef}!J20`, result: v.act_load_part },
      { formula: `${sRef}!J21`, result: v.act_load_unitized },
      { formula: `${sRef}!J22`, result: v.act_load_motor },
      { formula: `${sRef}!J23`, result: v.act_load_maffi },
      { formula: `SUM(AL${rNum}:AR${rNum})`, result: v.kpi.act_load_total },
      // Totals per category
      { formula: `AD${rNum}+AL${rNum}`, result: v.kpi.tot_cbu },
      { formula: `AE${rNum}+AM${rNum}`, result: v.kpi.tot_truck },
      { formula: `AF${rNum}+AN${rNum}`, result: v.kpi.tot_hh },
      { formula: `AG${rNum}+AO${rNum}`, result: v.kpi.tot_part },
      { formula: `AH${rNum}+AP${rNum}`, result: v.kpi.tot_unitized },
      { formula: `AI${rNum}+AQ${rNum}`, result: v.kpi.tot_motor },
      { formula: `AJ${rNum}+AR${rNum}`, result: v.kpi.tot_maffi },
      { formula: `AK${rNum}+AS${rNum}`, result: v.kpi.act_grand_total },
      // KPIs (BT, ET, NOT+IT in Excel day fractions, ET/BT, USH, BOR)
      { formula: `${sRef}!B48`, result: v.kpi.bt_minutes / (24 * 60) },
      { formula: `${sRef}!F48`, result: v.kpi.et_minutes / (24 * 60) },
      { formula: `${sRef}!D48`, result: v.kpi.not_it_minutes / (24 * 60) },
      { formula: `${sRef}!H48`, result: v.kpi.et_bt_ratio },
      { formula: `${sRef}!J48`, result: Number(v.kpi.ush.toFixed(2)) },
      { formula: `BB${rNum}/$BJ$2`, result: v.kpi.bor },
      v.port_origin,
      v.port_destination,
    ]);

    // Format date/time/number cells
    for (const colIdx of [8, 10, 12, 14, 16, 18, 20, 22, 24, 26]) {
      row.getCell(colIdx).numFmt = "dd/mm/yyyy";
    }
    for (const colIdx of [9, 11, 13, 15, 17, 19, 21, 23, 25, 27]) {
      row.getCell(colIdx).numFmt = "hh:mm";
    }
    row.getCell(54).numFmt = "[h]:mm";
    row.getCell(55).numFmt = "[h]:mm";
    row.getCell(56).numFmt = "[h]:mm";
    row.getCell(57).numFmt = "0.0%";
    row.getCell(58).numFmt = "0.00";
    row.getCell(59).numFmt = "0.00%";
    row.eachCell((c) => {
      c.border = THIN_BORDER;
      c.font = { size: 9, name: "Calibri" };
    });
  });

  if (report.vessels.length > 0) {
    const sumEndRow = sumStartRow + report.vessels.length - 1;
    const totalRow = wsSum.addRow([]);
    const avgRow = wsSum.addRow([]);
    totalRow.getCell(1).value = "TOTAL";
    avgRow.getCell(1).value = "AVERAGE";

    const sumCols = [
      6, 7,
      ...Array.from({ length: 24 }, (_, i) => 30 + i),
      54, 55, 56, 59,
    ];
    const avgCols = [
      6, 7,
      ...Array.from({ length: 24 }, (_, i) => 30 + i),
      54, 55, 56, 57, 58, 59,
    ];

    for (const ci of sumCols) {
      const colL = wsSum.getColumn(ci).letter;
      totalRow.getCell(ci).value = { formula: `SUM(${colL}${sumStartRow}:${colL}${sumEndRow})` };
    }
    for (const ci of avgCols) {
      const colL = wsSum.getColumn(ci).letter;
      avgRow.getCell(ci).value = { formula: `AVERAGE(${colL}${sumStartRow}:${colL}${sumEndRow})` };
    }

    for (const r of [totalRow, avgRow]) {
      r.getCell(54).numFmt = "[h]:mm";
      r.getCell(55).numFmt = "[h]:mm";
      r.getCell(56).numFmt = "[h]:mm";
      r.getCell(57).numFmt = "0.0%";
      r.getCell(58).numFmt = "0.00";
      r.getCell(59).numFmt = "0.00%";
      for (let c = 1; c <= sumHeaders.length; c++) {
        const cell = r.getCell(c);
        cell.fill = TOTAL_FILL;
        cell.font = { bold: true, size: 9, name: "Calibri" };
        cell.border = THIN_BORDER;
      }
    }
  }

  // 5. Per-Shipping-Line tabs (Auto-populated, replacing manual copy-paste tabs)
  for (const grp of report.pelayaran) {
    const tabName = grp.group === "E C L" ? "ECL" : grp.group === "M O L" ? "MOL" : grp.group === "W W O" ? "WWO" : grp.group;
    const wsLine = wb.addWorksheet(tabName);
    wsLine.columns = [
      { width: 30 },
      { width: 12 },
      { width: 12 },
      { width: 12 },
      { width: 12 },
      { width: 12 },
      { width: 14 },
      { width: 16 },
    ];
    wsLine.mergeCells("A1:H1");
    wsLine.getCell("A1").value = `${grp.group} — PERFORMA KAPAL ${monthLabel} ${year}`;
    wsLine.getCell("A1").fill = NAVY_FILL;
    wsLine.getCell("A1").font = { bold: true, size: 11, color: { argb: "FFFFFFFF" } };
    wsLine.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

    const lHdr = wsLine.addRow([
      "NAMA KAPAL / VOYAGE",
      "BONGKAR",
      "MUAT",
      "TOTAL",
      "USH",
      "TARGET KSOP",
      "ET/BT",
      "STATUS SANDAR",
    ]);
    styleHeaderRow(lHdr, SUBHEADER_FILL);

    for (const v of grp.vessels) {
      const r = wsLine.addRow([
        `${v.vessel_name}. ${v.voyage}`,
        v.kpi.act_disc_total,
        v.kpi.act_load_total,
        { formula: `B${wsLine.rowCount + 1}+C${wsLine.rowCount + 1}`, result: v.kpi.act_grand_total },
        Number(v.kpi.ush.toFixed(2)),
        grp.ksop_target,
        v.kpi.et_bt_ratio,
        v.status_sandar,
      ]);
      r.getCell(5).numFmt = "0.00";
      r.getCell(7).numFmt = "0.0%";
      r.eachCell((c) => {
        c.border = THIN_BORDER;
        c.font = { size: 10, name: "Calibri" };
      });
    }
  }

  // 6. DYNAMIC VESSEL SHEETS (ONLY realized vessels of this month!)
  for (const v of report.vessels) {
    const sheetName = vesselSheetMap.get(v.id)!;
    buildVesselSheet(wb, sheetName, v, avLastRow);
  }

  const arrBuf = await wb.xlsx.writeBuffer();
  const buffer = Buffer.from(arrBuf);
  const filename = `VESSEL_SUMMARY_-_${monthLabel}_${year}.xlsx`;
  return { buffer, filename };
}

function buildVesselSheet(
  wb: ExcelJS.Workbook,
  sheetName: string,
  v: VesselCallWithKPI,
  avLastRow: number
) {
  const ws = wb.addWorksheet(sheetName);
  ws.columns = [
    { width: 4 },
    { width: 22 },
    { width: 15 },
    { width: 4 },
    { width: 15 },
    { width: 4 },
    { width: 4 },
    { width: 22 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 16 },
  ];

  // Titles
  ws.mergeCells("A2:F2");
  ws.getCell("A2").value = "RAPAT KOORDINASI RENCANA PENYANDARAN KAPAL";
  ws.getCell("A2").fill = NAVY_FILL;
  ws.getCell("A2").font = { bold: true, size: 11, color: { argb: "FFFFFFFF" } };
  ws.getCell("A2").alignment = { horizontal: "center", vertical: "middle" };

  ws.mergeCells("H2:L2");
  ws.getCell("H2").value = "REALISASI PENYANDARAN KAPAL";
  ws.getCell("H2").fill = SUBHEADER_FILL;
  ws.getCell("H2").font = { bold: true, size: 11, color: { argb: "FFFFFFFF" } };
  ws.getCell("H2").alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(2).height = 24;

  ws.getCell("B3").value = "Tgl Rapat";
  ws.getCell("C3").value = excelDateSerial(v.meeting_date);
  ws.getCell("C3").numFmt = "dd/mm/yyyy";
  ws.getCell("H3").value = "Tgl Realisasi";
  ws.getCell("I3").value = excelDateSerial(v.realization_date || v.atd_date);
  ws.getCell("I3").numFmt = "dd/mm/yyyy";

  // Left & Right metadata rows (Rows 5..14)
  const metaRows: [number, string, unknown, unknown, string, unknown, unknown][] = [
    [5, "PELAYARAN / AGEN", v.shipping_line, v.shipping_agent, "PELAYARAN / AGEN", { formula: "C5", result: v.shipping_line }, { formula: "E5", result: v.shipping_agent }],
    [6, "NAMA KAPAL / VOYAGE", v.vessel_name, v.voyage, "NAMA KAPAL / VOYAGE", { formula: "C6", result: v.vessel_name }, { formula: "E6", result: v.voyage }],
    [7, "LOA / GT", v.loa, v.gt, "LOA / GT", { formula: "C7", result: v.loa }, { formula: "E7", result: v.gt }],
    [8, "RENCANA TIBA (ETA)", excelDateSerial(v.eta_date), excelTimeFraction(v.eta_time), "REALISASI TIBA (ATA)", excelDateSerial(v.ata_date), excelTimeFraction(v.ata_time)],
    [9, "RENCANA SANDAR (ETB)", excelDateSerial(v.etb_date), excelTimeFraction(v.etb_time), "REALISASI SANDAR (ATB)", excelDateSerial(v.atb_date), excelTimeFraction(v.atb_time)],
    [10, "RENCANA MULAI (ETS)", excelDateSerial(v.ets_date), excelTimeFraction(v.ets_time), "REALISASI MULAI (ATS)", excelDateSerial(v.ats_date), excelTimeFraction(v.ats_time)],
    [11, "RENCANA SELESAI (ETC)", excelDateSerial(v.etc_date), excelTimeFraction(v.etc_time), "REALISASI SELESAI (ATC)", excelDateSerial(v.atc_date), excelTimeFraction(v.atc_time)],
    [12, "RENCANA TOLAK (ETD)", excelDateSerial(v.etd_date), excelTimeFraction(v.etd_time), "REALISASI TOLAK (ATD)", excelDateSerial(v.atd_date), excelTimeFraction(v.atd_time)],
    [13, "DERMAGA / POSISI / KADE", `${v.berth_name} / ${v.berth_side}`, `${v.start_kade} - ${v.end_kade}`, "STEVEDORING / GANG", v.stevedoring, v.gang_count],
    [14, "EX. KAPAL", v.ex_vessel, "", "STATUS SANDAR / TOLAK", v.status_sandar, v.status_tolak],
  ];

  for (const [rIdx, lLbl, l1, l2, rLbl, r1, r2] of metaRows) {
    const row = ws.getRow(rIdx);
    row.getCell(1).value = rIdx - 4;
    row.getCell(2).value = lLbl;
    row.getCell(3).value = l1 as ExcelJS.CellValue;
    row.getCell(4).value = "/";
    row.getCell(5).value = l2 as ExcelJS.CellValue;

    row.getCell(7).value = rIdx - 4;
    row.getCell(8).value = rLbl;
    row.getCell(9).value = r1 as ExcelJS.CellValue;
    row.getCell(10).value = "/";
    row.getCell(11).value = r2 as ExcelJS.CellValue;

    if (rIdx >= 8 && rIdx <= 12) {
      row.getCell(3).numFmt = "dd/mm/yyyy";
      row.getCell(5).numFmt = "hh:mm";
      row.getCell(9).numFmt = "dd/mm/yyyy";
      row.getCell(11).numFmt = "hh:mm";
    }
    for (const c of [1, 2, 3, 4, 5, 7, 8, 9, 10, 11]) {
      row.getCell(c).border = THIN_BORDER;
      row.getCell(c).font = { size: 9, name: "Calibri", bold: c === 2 || c === 8 };
    }
  }

  // Cargo Matrix (Rows 16..24) — ALL 7 CATEGORIES!
  const cHdr = ws.getRow(16);
  cHdr.getCell(2).value = "RENCANA MUATAN";
  cHdr.getCell(3).value = "BONGKAR";
  cHdr.getCell(4).value = "MUAT";
  cHdr.getCell(5).value = "TOTAL";
  cHdr.getCell(8).value = "REALISASI MUATAN";
  cHdr.getCell(9).value = "BONGKAR";
  cHdr.getCell(10).value = "MUAT";
  cHdr.getCell(11).value = "TOTAL";
  for (const c of [2, 3, 4, 5, 8, 9, 10, 11]) {
    cHdr.getCell(c).fill = SUBHEADER_FILL;
    cHdr.getCell(c).font = { bold: true, color: { argb: "FFFFFFFF" }, size: 9 };
    cHdr.getCell(c).alignment = { horizontal: "center" };
    cHdr.getCell(c).border = THIN_BORDER;
  }

  const cargoRows: [string, number, number, number, number][] = [
    ["MOBIL (CBU)", v.plan_disc_cbu, v.plan_load_cbu, v.act_disc_cbu, v.act_load_cbu],
    ["TRUK / BUS", v.plan_disc_truck, v.plan_load_truck, v.act_disc_truck, v.act_load_truck],
    ["ALAT BERAT (HH)", v.plan_disc_hh, v.plan_load_hh, v.act_disc_hh, v.act_load_hh],
    ["SPARE PART", v.plan_disc_part, v.plan_load_part, v.act_disc_part, v.act_load_part],
    ["UNITIZED CARGO", v.plan_disc_unitized, v.plan_load_unitized, v.act_disc_unitized, v.act_load_unitized],
    ["MOTOR", v.plan_disc_motor, v.plan_load_motor, v.act_disc_motor, v.act_load_motor],
    ["MAFFI", v.plan_disc_maffi, v.plan_load_maffi, v.act_disc_maffi, v.act_load_maffi],
  ];
  cargoRows.forEach(([label, pd, pl, ad, al], idx) => {
    const rNum = 17 + idx;
    const row = ws.getRow(rNum);
    row.getCell(2).value = label;
    row.getCell(3).value = pd;
    row.getCell(4).value = pl;
    row.getCell(5).value = { formula: `C${rNum}+D${rNum}`, result: pd + pl };
    row.getCell(8).value = label;
    row.getCell(9).value = ad;
    row.getCell(10).value = al;
    row.getCell(11).value = { formula: `I${rNum}+J${rNum}`, result: ad + al };
    for (const c of [2, 3, 4, 5, 8, 9, 10, 11]) {
      row.getCell(c).border = THIN_BORDER;
      row.getCell(c).font = { size: 9, name: "Calibri" };
    }
  });

  const totRow = ws.getRow(24);
  totRow.getCell(2).value = "TOTAL";
  totRow.getCell(3).value = { formula: "SUM(C17:C23)", result: v.kpi.plan_disc_total };
  totRow.getCell(4).value = { formula: "SUM(D17:D23)", result: v.kpi.plan_load_total };
  totRow.getCell(5).value = { formula: "SUM(E17:E23)", result: v.kpi.plan_grand_total };
  totRow.getCell(8).value = "TOTAL";
  totRow.getCell(9).value = { formula: "SUM(I17:I23)", result: v.kpi.act_disc_total };
  totRow.getCell(10).value = { formula: "SUM(J17:J23)", result: v.kpi.act_load_total };
  totRow.getCell(11).value = { formula: "SUM(K17:K23)", result: v.kpi.act_grand_total };
  for (const c of [2, 3, 4, 5, 8, 9, 10, 11]) {
    totRow.getCell(c).fill = TOTAL_FILL;
    totRow.getCell(c).font = { bold: true, size: 9 };
    totRow.getCell(c).border = THIN_BORDER;
  }

  // Activity Log Section (Rows 27..45)
  ws.getCell("B26").value = "LOG KEGIATAN KAPAL (NOT / IT)";
  ws.getCell("B26").font = { bold: true, size: 10, color: { argb: "FF0F2942" } };
  const aHdr = ws.getRow(27);
  ["NO", "MULAI TGL", "MULAI JAM", "AKHIR TGL", "AKHIR JAM", "KEGIATAN", "COUNTED", "DURASI (NOT/IT)"].forEach(
    (h, idx) => {
      const cell = aHdr.getCell(idx + 1);
      cell.value = h;
      cell.fill = SUBHEADER_FILL;
      cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 9 };
      cell.alignment = { horizontal: "center" };
      cell.border = THIN_BORDER;
    }
  );

  const maxLogRows = Math.max(18, v.activities.length);
  for (let i = 0; i < Math.min(18, maxLogRows); i++) {
    const rNum = 28 + i;
    const log = v.activities[i];
    const row = ws.getRow(rNum);
    row.getCell(1).value = i + 1;
    if (log) {
      row.getCell(2).value = excelDateSerial(log.start_date);
      row.getCell(3).value = excelTimeFraction(log.start_time);
      row.getCell(4).value = excelDateSerial(log.end_date);
      row.getCell(5).value = excelTimeFraction(log.end_time);
      row.getCell(6).value = log.activity_name;
      row.getCell(7).value = {
        formula: `IFERROR(VLOOKUP(F${rNum},'ACTIVITY+VESSEL'!$A$2:$C$${avLastRow},3,FALSE),"NO")`,
        result: log.counted ? "YES" : "NO",
      };
      row.getCell(8).value = {
        formula: `IF(G${rNum}="YES",IF(D${rNum}=B${rNum},E${rNum}-C${rNum},((D${rNum}-B${rNum})-C${rNum})+E${rNum}),0)`,
        result: (log.duration_minutes || 0) / (24 * 60),
      };
    } else {
      row.getCell(8).value = 0;
    }
    row.getCell(2).numFmt = "dd/mm/yyyy";
    row.getCell(3).numFmt = "hh:mm";
    row.getCell(4).numFmt = "dd/mm/yyyy";
    row.getCell(5).numFmt = "hh:mm";
    row.getCell(8).numFmt = "[h]:mm";
    for (let c = 1; c <= 8; c++) {
      row.getCell(c).border = THIN_BORDER;
      row.getCell(c).font = { size: 9, name: "Calibri" };
    }
  }

  // Row 46: Total NOT+IT
  const logTot = ws.getRow(46);
  logTot.getCell(6).value = "TOTAL NOT + IT";
  logTot.getCell(8).value = { formula: "SUM(H28:H45)", result: v.kpi.not_it_minutes / (24 * 60) };
  logTot.getCell(8).numFmt = "[h]:mm";
  for (let c = 1; c <= 8; c++) {
    logTot.getCell(c).fill = TOTAL_FILL;
    logTot.getCell(c).font = { bold: true, size: 9 };
    logTot.getCell(c).border = THIN_BORDER;
  }

  // Row 48: KPI Strip (Referenced by SUMMARY!)
  const kpiRow = ws.getRow(48);
  kpiRow.getCell(1).value = "BT";
  kpiRow.getCell(2).value = {
    formula: "IF(I12=I9,K12-K9,((I12-I9)-K9)+K12)",
    result: v.kpi.bt_minutes / (24 * 60),
  };
  kpiRow.getCell(2).numFmt = "[h]:mm";

  kpiRow.getCell(3).value = "NOT+IT";
  kpiRow.getCell(4).value = { formula: "H46", result: v.kpi.not_it_minutes / (24 * 60) };
  kpiRow.getCell(4).numFmt = "[h]:mm";

  kpiRow.getCell(5).value = "ET";
  kpiRow.getCell(6).value = { formula: "B48-D48", result: v.kpi.et_minutes / (24 * 60) };
  kpiRow.getCell(6).numFmt = "[h]:mm";

  kpiRow.getCell(7).value = "ET/BT";
  kpiRow.getCell(8).value = { formula: "IF(B48>0,F48/B48,0)", result: v.kpi.et_bt_ratio };
  kpiRow.getCell(8).numFmt = "0.0%";

  kpiRow.getCell(9).value = "USH";
  kpiRow.getCell(10).value = { formula: "IF(F48>0,K24/(F48*24),0)", result: Number(v.kpi.ush.toFixed(2)) };
  kpiRow.getCell(10).numFmt = "0.00";

  for (let c = 1; c <= 10; c++) {
    kpiRow.getCell(c).fill = c % 2 === 1 ? SOFT_FILL : TOTAL_FILL;
    kpiRow.getCell(c).font = { bold: true, size: 10, color: { argb: "FF0F2942" } };
    kpiRow.getCell(c).border = THIN_BORDER;
    kpiRow.getCell(c).alignment = { horizontal: "center" };
  }
}
