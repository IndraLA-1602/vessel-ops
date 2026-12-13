"use client";

import React, { useState } from "react";
import { Printer, X } from "lucide-react";
import { ComputedVesselKPI, MONTH_NAMES_ID, VesselActivityLog, VesselCallInput } from "@/lib/types";

const DAYS_EN = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
const MONTHS_EN = [
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
];

const CARGO_PRINT_ROWS = [
  { key: "cbu", label: "MOBIL" },
  { key: "truck", label: "TRUK / BUS" },
  { key: "hh", label: "ALAT BERAT" },
  { key: "part", label: "SPARE PART" },
  { key: "unitized", label: "UNITIZED CARGO" },
  { key: "motor", label: "MOTOR" },
  { key: "maffi", label: "MAFFI" },
] as const;

function parseIsoDate(iso: string | null | undefined): { y: number; m: number; d: number } | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!m) return null;
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
}

function fmtEnglishHeaderDate(iso: string | null | undefined): string {
  const p = parseIsoDate(iso);
  if (!p) return "-";
  const dt = new Date(p.y, p.m - 1, p.d);
  const day = DAYS_EN[dt.getDay()] || "";
  const mo = MONTHS_EN[p.m - 1] || String(p.m);
  return `${day}, ${String(p.d).padStart(2, "0")} ${mo} ${p.y}`;
}

function fmtIndoLongDate(iso: string | null | undefined): string {
  const p = parseIsoDate(iso);
  if (!p) return "";
  const mo = MONTH_NAMES_ID[p.m - 1] || String(p.m);
  return `${String(p.d).padStart(2, "0")} ${mo} ${p.y}`;
}

function fmtSlashDate(iso: string | null | undefined): string {
  const p = parseIsoDate(iso);
  if (!p) return "";
  return `${String(p.d).padStart(2, "0")}/${String(p.m).padStart(2, "0")}/${p.y}`;
}

function fmtDotTime(t: string | null | undefined): string {
  if (!t) return "";
  return t.trim().slice(0, 5).replace(":", ".");
}

function fmtDurationDot(mins: number): string {
  const safe = Math.max(0, Math.round(mins || 0));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${String(h).padStart(2, "0")}.${String(m).padStart(2, "0")}`;
}

function fmtNumDash(n: number | null | undefined): string {
  const v = Number(n) || 0;
  return v > 0 ? v.toLocaleString("id-ID") : "-";
}

function fmtPctIndo(ratio: number): string {
  const pct = (ratio || 0) * 100;
  return `${pct.toFixed(2).replace(".", ",")}%`;
}

function fmtEquipVal(v: string | null | undefined): string {
  const s = String(v || "").trim();
  if (!s || s === "0") return "-";
  return s;
}

export interface VesselBeritaAcaraPrintProps {
  form: VesselCallInput;
  kpi: ComputedVesselKPI;
  enrichedLogs: VesselActivityLog[];
  onClose: () => void;
}

export default function VesselBeritaAcaraPrint({
  form,
  kpi,
  enrichedLogs,
  onClose,
}: VesselBeritaAcaraPrintProps) {
  const [printScope, setPrintScope] = useState<"both" | "plan" | "actual">("both");

  const b = "1px solid #1e293b";
  const gray = "#D9D9D9";
  const yellow = "#FFFF00";
  const amber = "#FFC000";
  const cyan = "#00FFFF";

  const cellStyle: React.CSSProperties = {
    border: b,
    padding: "2px 6px",
    fontSize: 10.5,
    lineHeight: 1.28,
    color: "#000000",
    verticalAlign: "middle",
  };

  const numCell: React.CSSProperties = {
    ...cellStyle,
    background: gray,
    textAlign: "center",
    width: 24,
    fontWeight: 600,
  };

  const labelCell: React.CSSProperties = {
    ...cellStyle,
    borderRight: "none",
    paddingLeft: 8,
    fontWeight: 600,
    width: 175,
  };

  const colonCell: React.CSSProperties = {
    ...cellStyle,
    borderLeft: "none",
    borderRight: "none",
    width: 14,
    textAlign: "center",
    fontWeight: 700,
  };

  const showPlan = printScope === "both" || printScope === "plan";
  const showActual = printScope === "both" || printScope === "actual";

  // Pad activity rows so table matches official form neatly on 1 A4 page
  const minActRows = Math.max(12, enrichedLogs.length);
  const paddedLogs = Array.from({ length: minActRows }, (_, i) => enrichedLogs[i] || null);

  // Pad document rows neatly
  const docs = form.documents || [];
  const minDocRows = Math.max(6, docs.length);
  const paddedDocs = Array.from({ length: minDocRows }, (_, i) => docs[i] || null);

  const renderEquipStrip = () => (
    <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 0 }}>
      <tbody>
        <tr>
          <td style={{ ...cellStyle, background: cyan, fontWeight: 700, width: "12%" }}>TRUCK</td>
          <td style={{ ...cellStyle, textAlign: "right", width: "12%", fontWeight: 600 }}>
            {fmtEquipVal(form.equip_truck)}
          </td>
          <td style={{ ...cellStyle, background: cyan, fontWeight: 700, width: "13%" }}>LOWBET</td>
          <td style={{ ...cellStyle, textAlign: "right", width: "12%", fontWeight: 600 }}>
            {fmtEquipVal(form.equip_lowbed)}
          </td>
          <td style={{ ...cellStyle, background: cyan, fontWeight: 700, width: "13%" }}>FORKLIFT</td>
          <td style={{ ...cellStyle, textAlign: "right", width: "12%", fontWeight: 600 }}>
            {fmtEquipVal(form.equip_forklift)}
          </td>
          <td style={{ ...cellStyle, background: cyan, fontWeight: 700, width: "15%" }}>TUG MASTER</td>
          <td style={{ ...cellStyle, textAlign: "center", width: "11%", fontWeight: 600 }}>
            {fmtEquipVal(form.equip_tug_master)}
          </td>
        </tr>
      </tbody>
    </table>
  );

  const renderRows12To14 = () => (
    <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8 }}>
      <tbody>
        <tr>
          <td style={numCell}>12</td>
          <td style={{ ...labelCell, border: "none", paddingLeft: 8 }}>STEVEDORING</td>
          <td style={{ ...colonCell, border: "none" }}>:</td>
          <td style={{ ...cellStyle, border: "none", fontWeight: 600 }}>
            {form.stevedoring || "-"}
          </td>
        </tr>
        <tr>
          <td style={numCell}>13</td>
          <td style={{ ...labelCell, border: "none", paddingLeft: 8 }}>JUMLAH GANG</td>
          <td style={{ ...colonCell, border: "none" }}>:</td>
          <td style={{ ...cellStyle, border: "none", fontWeight: 600 }}>
            {form.gang_count || "-"}
          </td>
        </tr>
        <tr>
          <td style={numCell}>14</td>
          <td style={{ ...labelCell, border: "none", paddingLeft: 8 }}>ALAT BANTU OPERASIONAL</td>
          <td style={{ ...colonCell, border: "none" }}>:</td>
          <td style={{ ...cellStyle, border: "none" }} />
        </tr>
      </tbody>
    </table>
  );

  const renderCargoTable = (mode: "plan" | "actual") => {
    const isPlan = mode === "plan";
    const discTot = isPlan ? kpi.plan_disc_total : kpi.act_disc_total;
    const loadTot = isPlan ? kpi.plan_load_total : kpi.act_load_total;
    const grandTot = isPlan ? kpi.plan_grand_total : kpi.act_grand_total;

    return (
      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 10 }}>
        <thead>
          <tr>
            <th
              colSpan={4}
              style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, padding: "3px 6px" }}
            >
              {isPlan ? "RENCANA KEGIATAN BONGKAR DAN MUAT" : "REALISASI KEGIATAN BONGKAR DAN MUAT"}
            </th>
          </tr>
          <tr>
            <th style={{ ...cellStyle, background: gray, textAlign: "center", width: "31%", fontWeight: 700 }}>
              JENIS BARANG
            </th>
            <th style={{ ...cellStyle, background: gray, textAlign: "center", width: "23%", fontWeight: 700 }}>
              BONGKAR
            </th>
            <th style={{ ...cellStyle, background: gray, textAlign: "center", width: "23%", fontWeight: 700 }}>
              MUAT
            </th>
            <th style={{ ...cellStyle, background: gray, textAlign: "center", width: "23%", fontWeight: 700 }}>
              TOTAL
            </th>
          </tr>
        </thead>
        <tbody>
          {CARGO_PRINT_ROWS.map((row) => {
            const dKey = `${isPlan ? "plan" : "act"}_disc_${row.key}` as keyof VesselCallInput;
            const lKey = `${isPlan ? "plan" : "act"}_load_${row.key}` as keyof VesselCallInput;
            const dVal = Number(form[dKey]) || 0;
            const lVal = Number(form[lKey]) || 0;
            const tot = dVal + lVal;
            return (
              <tr key={row.key}>
                <td style={{ ...cellStyle, background: gray, fontWeight: 600 }}>{row.label}</td>
                <td style={{ ...cellStyle, textAlign: "right", fontWeight: 600 }}>{fmtNumDash(dVal)}</td>
                <td style={{ ...cellStyle, textAlign: "right", fontWeight: 600 }}>{fmtNumDash(lVal)}</td>
                <td style={{ ...cellStyle, background: gray, textAlign: "right", fontWeight: 700 }}>
                  {fmtNumDash(tot)}
                </td>
              </tr>
            );
          })}
          <tr>
            <td style={{ ...cellStyle, background: gray, fontWeight: 700 }}>TOTAL</td>
            <td style={{ ...cellStyle, background: gray, textAlign: "right", fontWeight: 700 }}>
              {fmtNumDash(discTot)}
            </td>
            <td style={{ ...cellStyle, background: gray, textAlign: "right", fontWeight: 700 }}>
              {fmtNumDash(loadTot)}
            </td>
            <td style={{ ...cellStyle, background: gray, textAlign: "right", fontWeight: 800 }}>
              {fmtNumDash(grandTot)}
            </td>
          </tr>
        </tbody>
      </table>
    );
  };

  return (
    <div className="ba-print-overlay">
      {/* Screen-only toolbar */}
      <div
        className="no-print"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 10,
          background: "#0f172a",
          color: "#f8fafc",
          padding: "12px 20px",
          borderBottom: "1px solid #334155",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <strong style={{ fontSize: 14 }}>
            Pratinjau Cetak Resmi — {form.vessel_name || "Kapal"} ({form.voyage || "-"})
          </strong>
          <div style={{ display: "inline-flex", gap: 4, background: "#1e293b", padding: 3, borderRadius: 8 }}>
            {(
              [
                ["both", "2 Halaman (Rencana + Realisasi)"],
                ["plan", "Hal. 1 (Rencana)"],
                ["actual", "Hal. 2 (Realisasi)"],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPrintScope(k)}
                style={{
                  padding: "5px 10px",
                  borderRadius: 6,
                  border: "none",
                  cursor: "pointer",
                  fontSize: 12,
                  fontWeight: 700,
                  background: printScope === k ? "#0284c7" : "transparent",
                  color: printScope === k ? "#ffffff" : "#cbd5e1",
                }}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
            <Printer size={14} /> Cetak / Simpan PDF
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{ background: "#334155", color: "#fff", border: "1px solid #475569" }}
            onClick={onClose}
          >
            <X size={14} /> Tutup
          </button>
        </div>
      </div>

      {/* PRINTABLE SHEETS CONTAINER */}
      <div className="ba-pages-wrap">
        {/* =================================================================
            HALAMAN 1: RAPAT KOORDINASI RENCANA PENYANDARAN KAPAL
           ================================================================= */}
        {showPlan && (
          <div className="ba-a4-sheet">
            {/* Top-right Official Pelindo Multi Terminal IPCC Logo */}
            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 6 }}>
              <img
                src="/images/pelindo-ipcc-logo.png"
                alt="Pelindo Multi Terminal — IPCC Terminal Kendaraan"
                style={{ height: 42, width: "auto", objectFit: "contain" }}
              />
            </div>

            {/* Official Title Banner */}
            <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 14 }}>
              <tbody>
                <tr>
                  <td
                    style={{
                      border: b,
                      background: gray,
                      textAlign: "center",
                      fontWeight: 900,
                      fontSize: 15,
                      padding: "4px 8px",
                      color: "#000",
                    }}
                  >
                    RAPAT KOORDINASI RENCANA PENYANDARAN KAPAL
                  </td>
                </tr>
                <tr>
                  <td
                    style={{
                      border: b,
                      background: amber,
                      textAlign: "center",
                      fontWeight: 700,
                      fontSize: 11.5,
                      padding: "3px 8px",
                      color: "#000",
                    }}
                  >
                    {fmtEnglishHeaderDate(form.meeting_date || form.eta_date)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* RENCANA SANDAR KAPAL (Rows 1..11) */}
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th
                    colSpan={10}
                    style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, padding: "3px 6px" }}
                  >
                    RENCANA SANDAR KAPAL
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={numCell}>1</td>
                  <td style={{ ...labelCell, borderBottom: "none" }}>PELAYARAN / AGEN</td>
                  <td style={{ ...colonCell, borderBottom: "none" }}>:</td>
                  <td colSpan={3} style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 700 }}>
                    {form.shipping_line || "-"}
                  </td>
                  <td style={{ ...cellStyle, border: "none", textAlign: "center", width: 18 }}>/</td>
                  <td colSpan={3} style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 700 }}>
                    {form.shipping_agent || "-"}
                  </td>
                </tr>
                <tr>
                  <td style={numCell}>2</td>
                  <td style={{ ...labelCell, borderTop: "none", borderBottom: "none" }}>NAMA KAPAL / VOYAGE</td>
                  <td style={{ ...colonCell, borderTop: "none", borderBottom: "none" }}>:</td>
                  <td colSpan={4} style={{ ...cellStyle, border: "none", textAlign: "center", fontWeight: 700 }}>
                    {form.vessel_name || "-"}
                  </td>
                  <td style={{ ...cellStyle, border: "none", textAlign: "center", width: 16 }}>/</td>
                  <td colSpan={2} style={{ ...cellStyle, background: amber, textAlign: "center", fontWeight: 700 }}>
                    {form.voyage || "-"}
                  </td>
                </tr>
                <tr>
                  <td style={numCell}>3</td>
                  <td style={{ ...labelCell, borderTop: "none", borderBottom: "none" }}>LOA / GT</td>
                  <td style={{ ...colonCell, borderTop: "none", borderBottom: "none" }}>:</td>
                  <td colSpan={2} style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 700 }}>
                    {form.loa ? form.loa : "-"}
                  </td>
                  <td style={{ ...cellStyle, border: "none", textAlign: "center", width: 16 }}>/</td>
                  <td colSpan={2} style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 700 }}>
                    {form.gt ? form.gt.toLocaleString("id-ID") : "-"}
                  </td>
                  <td colSpan={2} style={{ ...cellStyle, border: "none" }} />
                </tr>
                {(
                  [
                    [4, "RENCANA TIBA", form.eta_date, form.eta_time, false],
                    [5, "RENCANA SANDAR", form.etb_date, form.etb_time, false],
                    [6, "RENCANA MULAI KERJA", form.ets_date, form.ets_time, false],
                    [7, "RENCANA SELESAI KERJA", form.etc_date, form.etc_time, false],
                    [8, "RENCANA TOLAK", form.etd_date, form.etd_time, false],
                    [9, "RPKOP", form.rpkop_date, form.rpkop_time, true],
                  ] as const
                ).map(([no, lbl, dt, tm, isAmber]) => (
                  <tr key={no}>
                    <td style={numCell}>{no}</td>
                    <td style={{ ...labelCell, borderTop: "none", borderBottom: "none" }}>{lbl}</td>
                    <td style={{ ...colonCell, borderTop: "none", borderBottom: "none" }}>:</td>
                    <td
                      colSpan={3}
                      style={{
                        ...cellStyle,
                        border: isAmber ? b : "none",
                        background: isAmber ? amber : "transparent",
                        textAlign: "center",
                        fontWeight: 600,
                      }}
                    >
                      {fmtIndoLongDate(dt)}
                    </td>
                    <td style={{ ...cellStyle, border: "none", textAlign: "center" }}>/</td>
                    <td
                      colSpan={3}
                      style={{
                        ...cellStyle,
                        border: isAmber ? b : "none",
                        background: isAmber ? amber : "transparent",
                        textAlign: "center",
                        fontWeight: 600,
                      }}
                    >
                      {fmtDotTime(tm)}
                    </td>
                  </tr>
                ))}
                <tr>
                  <td style={numCell}>10</td>
                  <td style={{ ...labelCell, borderTop: "none", borderBottom: "none" }}>DERMAGA / KADE / POSISI</td>
                  <td style={{ ...colonCell, borderTop: "none", borderBottom: "none" }}>:</td>
                  <td style={{ ...cellStyle, border: "none", textAlign: "center", fontWeight: 700 }}>
                    {form.berth_name || "TPT II"}
                  </td>
                  <td style={{ ...cellStyle, border: "none", textAlign: "center", width: 14 }}>/</td>
                  <td style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 700 }}>
                    {form.berth_side || "-"}
                  </td>
                  <td style={{ ...cellStyle, border: "none", textAlign: "center" }}>-</td>
                  <td style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 700 }}>
                    {form.start_kade}
                  </td>
                  <td style={{ ...cellStyle, border: "none", textAlign: "center", width: 14 }}>/</td>
                  <td style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 700 }}>
                    {form.end_kade}
                  </td>
                </tr>
                <tr>
                  <td style={numCell}>11</td>
                  <td style={{ ...labelCell, borderTop: "none", borderBottom: "none" }}>EX. KAPAL</td>
                  <td style={{ ...colonCell, borderTop: "none", borderBottom: "none" }}>:</td>
                  <td colSpan={7} style={{ ...cellStyle, background: amber, textAlign: "center", fontWeight: 700 }}>
                    {form.ex_vessel || "-"}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* RENCANA KEGIATAN BONGKAR DAN MUAT */}
            {renderCargoTable("plan")}

            {/* ROWS 12-14 & ALAT BANTU OPERASIONAL */}
            {renderRows12To14()}
            {renderEquipStrip()}

            {/* TANJUNG PRIOK DATE & 3-COLUMN SIGNATURE BLOCK */}
            <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 10, marginTop: 18, marginBottom: 16 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#000" }}>TANJUNG PRIOK,</span>
              <span
                style={{
                  border: b,
                  background: yellow,
                  padding: "2px 26px",
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#000",
                }}
              >
                {fmtIndoLongDate(form.meeting_date || form.eta_date) || "-"}
              </span>
            </div>

            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th style={{ ...cellStyle, width: "31%", textAlign: "center", padding: "6px 4px", fontWeight: 700 }}>
                    STEVEDORING<br />COMPANY
                  </th>
                  <th style={{ ...cellStyle, width: "31%", textAlign: "center", padding: "6px 4px", fontWeight: 700 }}>
                    PELAYARAN / AGEN
                  </th>
                  <th style={{ ...cellStyle, width: "38%", textAlign: "center", padding: "6px 4px", fontWeight: 700 }}>
                    DBM.<br />PERENCANAAN &amp; PENGENDALIAN
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ ...cellStyle, height: 84, verticalAlign: "bottom", textAlign: "center", paddingBottom: 6 }}>
                    ..................................................
                  </td>
                  <td style={{ ...cellStyle, height: 84, verticalAlign: "bottom", textAlign: "center", paddingBottom: 6 }}>
                    ..................................................
                  </td>
                  <td style={{ ...cellStyle, height: 84, verticalAlign: "bottom", textAlign: "center", paddingBottom: 6 }}>
                    ( .................................................. )
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* =================================================================
            HALAMAN 2: REALISASI PENYANDARAN KAPAL
           ================================================================= */}
        {showActual && (
          <div className={`ba-a4-sheet ${showPlan ? "ba-page-break" : ""}`}>
            {/* Top-right Official Pelindo Multi Terminal IPCC Logo */}
            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 4 }}>
              <img
                src="/images/pelindo-ipcc-logo.png"
                alt="Pelindo Multi Terminal — IPCC Terminal Kendaraan"
                style={{ height: 34, width: "auto", objectFit: "contain" }}
              />
            </div>

            {/* Official Title Banner */}
            <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 8 }}>
              <tbody>
                <tr>
                  <td
                    style={{
                      border: b,
                      background: gray,
                      textAlign: "center",
                      fontWeight: 900,
                      fontSize: 14,
                      padding: "3px 8px",
                      color: "#000",
                    }}
                  >
                    REALISASI PENYANDARAN KAPAL
                  </td>
                </tr>
                <tr>
                  <td
                    style={{
                      border: b,
                      background: amber,
                      textAlign: "center",
                      fontWeight: 700,
                      fontSize: 10.5,
                      padding: "2px 8px",
                      color: "#000",
                    }}
                  >
                    {fmtEnglishHeaderDate(form.realization_date || form.atb_date)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* REALISASI SANDAR KAPAL (Rows 1..11) */}
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th
                    colSpan={10}
                    style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, padding: "2px 6px" }}
                  >
                    REALISASI SANDAR KAPAL
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={numCell}>1</td>
                  <td style={{ ...labelCell, borderBottom: "none" }}>PELAYARAN / AGEN</td>
                  <td style={{ ...colonCell, borderBottom: "none" }}>:</td>
                  <td colSpan={3} style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 700 }}>
                    {form.shipping_line || "-"}
                  </td>
                  <td style={{ ...cellStyle, border: "none", textAlign: "center", width: 16 }}>/</td>
                  <td colSpan={3} style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 700 }}>
                    {form.shipping_agent || "-"}
                  </td>
                </tr>
                <tr>
                  <td style={numCell}>2</td>
                  <td style={{ ...labelCell, borderTop: "none", borderBottom: "none" }}>NAMA KAPAL / VOYAGE</td>
                  <td style={{ ...colonCell, borderTop: "none", borderBottom: "none" }}>:</td>
                  <td colSpan={4} style={{ ...cellStyle, border: "none", textAlign: "center", fontWeight: 700 }}>
                    {form.vessel_name || "-"}
                  </td>
                  <td style={{ ...cellStyle, border: "none", textAlign: "center" }}>/</td>
                  <td colSpan={2} style={{ ...cellStyle, background: amber, textAlign: "center", fontWeight: 700 }}>
                    {form.voyage || "-"}
                  </td>
                </tr>
                <tr>
                  <td style={numCell}>3</td>
                  <td style={{ ...labelCell, borderTop: "none", borderBottom: "none" }}>LOA / GT</td>
                  <td style={{ ...colonCell, borderTop: "none", borderBottom: "none" }}>:</td>
                  <td colSpan={2} style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 700 }}>
                    {form.loa ? form.loa : "-"}
                  </td>
                  <td style={{ ...cellStyle, border: "none", textAlign: "center" }}>/</td>
                  <td colSpan={2} style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 700 }}>
                    {form.gt ? form.gt.toLocaleString("id-ID") : "-"}
                  </td>
                  <td colSpan={2} style={{ ...cellStyle, border: "none" }} />
                </tr>
                {(
                  [
                    [4, "REALISASI TIBA", form.ata_date, form.ata_time],
                    [5, "REALISASI SANDAR", form.atb_date, form.atb_time],
                    [6, "REALISASI MULAI KERJA", form.ats_date, form.ats_time],
                    [7, "REALISASI SELESAI KERJA", form.atc_date, form.atc_time],
                    [8, "REALISASI TOLAK", form.atd_date, form.atd_time],
                  ] as const
                ).map(([no, lbl, dt, tm]) => (
                  <tr key={no}>
                    <td style={numCell}>{no}</td>
                    <td style={{ ...labelCell, borderTop: "none", borderBottom: "none" }}>{lbl}</td>
                    <td style={{ ...colonCell, borderTop: "none", borderBottom: "none" }}>:</td>
                    <td colSpan={3} style={{ ...cellStyle, border: "none", textAlign: "center", fontWeight: 600 }}>
                      {fmtIndoLongDate(dt)}
                    </td>
                    <td style={{ ...cellStyle, border: "none", textAlign: "center" }}>/</td>
                    <td colSpan={3} style={{ ...cellStyle, border: "none", textAlign: "center", fontWeight: 600 }}>
                      {fmtDotTime(tm)}
                    </td>
                  </tr>
                ))}
                <tr>
                  <td style={numCell}>9</td>
                  <td style={{ ...labelCell, borderTop: "none", borderBottom: "none" }}>RPKOP</td>
                  <td style={{ ...colonCell, borderTop: "none", borderBottom: "none" }}>:</td>
                  <td colSpan={3} style={{ ...cellStyle, background: "#000000", color: "#000000" }}>&nbsp;</td>
                  <td style={{ ...cellStyle, border: "none", textAlign: "center" }}>/</td>
                  <td colSpan={3} style={{ ...cellStyle, background: "#000000", color: "#000000" }}>&nbsp;</td>
                </tr>
                <tr>
                  <td style={numCell}>10</td>
                  <td style={{ ...labelCell, borderTop: "none", borderBottom: "none" }}>DERMAGA / KADE / POSISI</td>
                  <td style={{ ...colonCell, borderTop: "none", borderBottom: "none" }}>:</td>
                  <td style={{ ...cellStyle, background: amber, textAlign: "center", fontWeight: 700 }}>
                    {form.berth_name || "TPT II"}
                  </td>
                  <td style={{ ...cellStyle, border: "none", textAlign: "center" }}>/</td>
                  <td style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 700 }}>
                    {form.berth_side || "-"}
                  </td>
                  <td style={{ ...cellStyle, border: "none", textAlign: "center" }}>-</td>
                  <td style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 700 }}>
                    {form.start_kade}
                  </td>
                  <td style={{ ...cellStyle, border: "none", textAlign: "center" }}>/</td>
                  <td style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 700 }}>
                    {form.end_kade}
                  </td>
                </tr>
                <tr>
                  <td style={numCell}>11</td>
                  <td style={{ ...labelCell, borderTop: "none", borderBottom: "none" }}>EX. KAPAL</td>
                  <td style={{ ...colonCell, borderTop: "none", borderBottom: "none" }}>:</td>
                  <td colSpan={7} style={{ ...cellStyle, background: amber, textAlign: "center", fontWeight: 700 }}>
                    {form.ex_vessel || "-"}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* REALISASI KEGIATAN BONGKAR DAN MUAT */}
            {renderCargoTable("actual")}

            {/* KEGIATAN KAPAL (TIME SHEET LOGS) */}
            <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8 }}>
              <thead>
                <tr>
                  <th colSpan={6} style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700 }}>
                    KEGIATAN KAPAL
                  </th>
                </tr>
                <tr>
                  <th colSpan={2} style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700 }}>
                    MULAI
                  </th>
                  <th colSpan={2} style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700 }}>
                    AKHIR
                  </th>
                  <th rowSpan={2} style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, width: "33%" }}>
                    KEGIATAN
                  </th>
                  <th rowSpan={2} style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, width: "13%" }}>
                    WAKTU
                  </th>
                </tr>
                <tr>
                  <th style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, width: "15%" }}>
                    TANGGAL
                  </th>
                  <th style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, width: "12%" }}>
                    JAM
                  </th>
                  <th style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, width: "15%" }}>
                    TANGGAL
                  </th>
                  <th style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, width: "12%" }}>
                    JAM
                  </th>
                </tr>
              </thead>
              <tbody>
                {paddedLogs.map((log, idx) => (
                  <tr key={idx}>
                    <td style={{ ...cellStyle, textAlign: "center", height: 17 }}>
                      {log ? fmtSlashDate(log.start_date) : ""}
                    </td>
                    <td style={{ ...cellStyle, textAlign: "center" }}>
                      {log ? fmtDotTime(log.start_time) : ""}
                    </td>
                    <td style={{ ...cellStyle, textAlign: "center" }}>
                      {log ? fmtSlashDate(log.end_date) : ""}
                    </td>
                    <td style={{ ...cellStyle, textAlign: "center" }}>
                      {log ? fmtDotTime(log.end_time) : ""}
                    </td>
                    <td style={{ ...cellStyle, textAlign: "center", fontWeight: 600, fontSize: 9.8 }}>
                      {log ? log.activity_name : ""}
                    </td>
                    <td style={{ ...cellStyle, textAlign: "center", fontWeight: 600 }}>
                      {log ? fmtDurationDot(log.counted ? log.duration_minutes || 0 : 0) : ""}
                    </td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={5} style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700 }}>
                    TOTAL
                  </td>
                  <td style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 800 }}>
                    {fmtDurationDot(kpi.not_it_minutes)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* KPI STRIP (BT | NOT+IT | ET | ET/BT | USH) */}
            <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8 }}>
              <tbody>
                <tr>
                  <td style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, width: "9%" }}>BT</td>
                  <td style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 800, width: "11%" }}>
                    {fmtDurationDot(kpi.bt_minutes)}
                  </td>
                  <td style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, width: "11%" }}>NOT+IT</td>
                  <td style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 800, width: "11%" }}>
                    {fmtDurationDot(kpi.not_it_minutes)}
                  </td>
                  <td style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, width: "8%" }}>ET</td>
                  <td style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 800, width: "10%" }}>
                    {fmtDurationDot(kpi.et_minutes)}
                  </td>
                  <td style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, width: "10%" }}>ET/BT</td>
                  <td style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 800, width: "11%" }}>
                    {fmtPctIndo(kpi.et_bt_ratio)}
                  </td>
                  <td style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, width: "9%" }}>USH</td>
                  <td style={{ ...cellStyle, background: yellow, textAlign: "center", fontWeight: 800, width: "10%" }}>
                    {Math.round(kpi.ush)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* ROWS 12-14 & ALAT BANTU OPERASIONAL */}
            {renderRows12To14()}
            {renderEquipStrip()}

            {/* DOKUMEN TABLE */}
            <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8 }}>
              <thead>
                <tr>
                  <th colSpan={4} style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700 }}>
                    DOKUMEN
                  </th>
                </tr>
                <tr>
                  <th rowSpan={2} style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, width: "26%" }}>
                    MAKER
                  </th>
                  <th colSpan={2} style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, width: "48%" }}>
                    WAKTU PENGIRIMAN DOKUMEN
                  </th>
                  <th rowSpan={2} style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, width: "26%" }}>
                    KETERANGAN
                  </th>
                </tr>
                <tr>
                  <th style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, width: "24%" }}>
                    NPE
                  </th>
                  <th style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700, width: "24%" }}>
                    VIN LIST
                  </th>
                </tr>
              </thead>
              <tbody>
                {paddedDocs.map((doc, idx) => (
                  <tr key={idx}>
                    <td style={{ ...cellStyle, background: gray, height: 17, fontWeight: 600 }}>
                      {doc?.maker || ""}
                    </td>
                    <td style={{ ...cellStyle, textAlign: "center" }}>{doc?.npe_time || ""}</td>
                    <td style={{ ...cellStyle, textAlign: "center" }}>{doc?.vin_list_time || ""}</td>
                    <td style={{ ...cellStyle, background: gray }}>{doc?.remarks || ""}</td>
                  </tr>
                ))}
                <tr>
                  <td style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700 }}>TOTAL</td>
                  <td style={{ ...cellStyle, background: gray, textAlign: "right", fontWeight: 600 }}>
                    {docs.filter((d) => d.npe_time?.trim()).length || "-"}
                  </td>
                  <td style={{ ...cellStyle, background: gray, textAlign: "right", fontWeight: 600 }}>
                    {docs.filter((d) => d.vin_list_time?.trim()).length || "-"}
                  </td>
                  <td style={{ ...cellStyle, background: gray, textAlign: "center", fontWeight: 700 }}>00.00</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
