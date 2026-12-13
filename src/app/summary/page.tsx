"use client";

import { apiFetch } from "@/lib/client-auth";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppShell, { useAppContext } from "@/components/AppShell";
import { formatDurationHM, formatPercent } from "@/lib/kpi";
import type { MonthlyReportPayload } from "@/lib/reports";
import { MONTH_NAMES_ID } from "@/lib/types";

function SummaryContent() {
  const { year, month } = useAppContext();
  const [report, setReport] = useState<MonthlyReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"full" | "cargo" | "schedule">("full");

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch(`/api/reports/summary?year=${year}&month=${month}`)
      .then((r) => r.json())
      .then((data) => {
        if (active) {
          setReport(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [year, month]);

  const monthLabel = MONTH_NAMES_ID[month - 1] || String(month);

  if (loading || !report) {
    return (
      <div className="card">
        <div className="card-body" style={{ textAlign: "center", padding: 48, color: "#64748b" }}>
          Memuat tabel SUMMARY {monthLabel} {year}...
        </div>
      </div>
    );
  }

  const { vessels, summary_totals: tot, summary_averages: avg } = report;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>
            Rekap Bulanan (SUMMARY) — {monthLabel} {year}
          </h1>
          <p>
            Agregasi dinamis dari <strong className="mono">{vessels.length}</strong> kapal realisasi •
            7 kategori muatan (termasuk <strong>UNITIZED</strong> & <strong>MOTOR</strong>) •
            Basis BOR <span className="mono">{report.days_in_month}</span> hari ({report.days_in_month * 24} jam).
          </p>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <button
            className={`btn btn-sm ${viewMode === "full" ? "btn-primary" : "btn-outline"}`}
            onClick={() => setViewMode("full")}
          >
            Semua Kolom
          </button>
          <button
            className={`btn btn-sm ${viewMode === "cargo" ? "btn-primary" : "btn-outline"}`}
            onClick={() => setViewMode("cargo")}
          >
            Fokus Muatan & KPI
          </button>
          <button
            className={`btn btn-sm ${viewMode === "schedule" ? "btn-primary" : "btn-outline"}`}
            onClick={() => setViewMode("schedule")}
          >
            Fokus Jadwal & Status
          </button>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th className="navy center" rowSpan={2}>
                  No
                </th>
                <th className="navy sticky-col" rowSpan={2}>
                  Vessel / Voyage
                </th>
                <th className="navy" rowSpan={2}>
                  Line / Agent
                </th>
                <th className="navy right" rowSpan={2}>
                  LOA
                </th>
                <th className="navy right" rowSpan={2}>
                  GT
                </th>

                {(viewMode === "full" || viewMode === "schedule") && (
                  <>
                    <th className="sub center" colSpan={5}>
                      RENCANA (PLAN)
                    </th>
                    <th className="navy center" colSpan={5}>
                      REALISASI (ACTUAL)
                    </th>
                    <th className="sub center" colSpan={2}>
                      STATUS
                    </th>
                  </>
                )}

                {(viewMode === "full" || viewMode === "cargo") && (
                  <>
                    <th className="sub center" colSpan={8}>
                      BONGKAR (7 KATEGORI)
                    </th>
                    <th className="navy center" colSpan={8}>
                      MUAT (7 KATEGORI)
                    </th>
                    <th className="sub center" colSpan={1}>
                      GRAND
                    </th>
                    <th className="navy center" colSpan={6}>
                      KINERJA (KPI)
                    </th>
                  </>
                )}
              </tr>
              <tr>
                {(viewMode === "full" || viewMode === "schedule") && (
                  <>
                    <th>ETA</th>
                    <th>ETB</th>
                    <th>ETS</th>
                    <th>ETC</th>
                    <th>ETD</th>
                    <th>ATA</th>
                    <th>ATB</th>
                    <th>ATS</th>
                    <th>ATC</th>
                    <th>ATD</th>
                    <th>SANDAR</th>
                    <th>TOLAK</th>
                  </>
                )}

                {(viewMode === "full" || viewMode === "cargo") && (
                  <>
                    <th className="right">CBU</th>
                    <th className="right">TRUK</th>
                    <th className="right">HH</th>
                    <th className="right">PART</th>
                    <th className="right">UNITZ</th>
                    <th className="right">MTR</th>
                    <th className="right">MAFFI</th>
                    <th className="right">TOTAL</th>
                    <th className="right">CBU</th>
                    <th className="right">TRUK</th>
                    <th className="right">HH</th>
                    <th className="right">PART</th>
                    <th className="right">UNITZ</th>
                    <th className="right">MTR</th>
                    <th className="right">MAFFI</th>
                    <th className="right">TOTAL</th>
                    <th className="right">TOTAL</th>
                    <th className="right">BT</th>
                    <th className="right">ET</th>
                    <th className="right">NOT+IT</th>
                    <th className="right">ET/BT</th>
                    <th className="right">USH</th>
                    <th className="right">BOR</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {vessels.length === 0 ? (
                <tr>
                  <td colSpan={40} className="center" style={{ padding: 36, color: "#64748b" }}>
                    Belum ada kapal realisasi pada bulan {monthLabel} {year}.
                  </td>
                </tr>
              ) : (
                vessels.map((v, idx) => (
                  <tr key={v.id}>
                    <td className="center mono">{idx + 1}</td>
                    <td className="sticky-col" style={{ background: "var(--bg-surface)" }}>
                      <Link
                        href={`/vessels/${v.id}`}
                        style={{ fontWeight: 700, color: "var(--accent)" }}
                      >
                        {v.vessel_name}
                      </Link>
                      <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                        {v.voyage}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{v.shipping_line}</div>
                      <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{v.shipping_agent}</div>
                    </td>
                    <td className="right mono">{v.loa}</td>
                    <td className="right mono">{v.gt.toLocaleString("id-ID")}</td>

                    {(viewMode === "full" || viewMode === "schedule") && (
                      <>
                        <td className="mono" style={{ fontSize: 11 }}>{v.eta_date || "-"} {v.eta_time || ""}</td>
                        <td className="mono" style={{ fontSize: 11 }}>{v.etb_date || "-"} {v.etb_time || ""}</td>
                        <td className="mono" style={{ fontSize: 11 }}>{v.ets_date || "-"} {v.ets_time || ""}</td>
                        <td className="mono" style={{ fontSize: 11 }}>{v.etc_date || "-"} {v.etc_time || ""}</td>
                        <td className="mono" style={{ fontSize: 11 }}>{v.etd_date || "-"} {v.etd_time || ""}</td>
                        <td className="mono" style={{ fontSize: 11 }}>{v.ata_date || "-"} {v.ata_time || ""}</td>
                        <td className="mono" style={{ fontSize: 11 }}>{v.atb_date || "-"} {v.atb_time || ""}</td>
                        <td className="mono" style={{ fontSize: 11 }}>{v.ats_date || "-"} {v.ats_time || ""}</td>
                        <td className="mono" style={{ fontSize: 11 }}>{v.atc_date || "-"} {v.atc_time || ""}</td>
                        <td className="mono" style={{ fontSize: 11 }}>{v.atd_date || "-"} {v.atd_time || ""}</td>
                        <td>
                          <span
                            className={`badge ${
                              v.status_sandar.includes("DELAY") ? "badge-warning" : "badge-success"
                            }`}
                          >
                            {v.status_sandar}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              v.status_tolak.includes("DELAY") ? "badge-danger" : "badge-neutral"
                            }`}
                          >
                            {v.status_tolak}
                          </span>
                        </td>
                      </>
                    )}

                    {(viewMode === "full" || viewMode === "cargo") && (
                      <>
                        <td className="right mono">{v.act_disc_cbu}</td>
                        <td className="right mono">{v.act_disc_truck}</td>
                        <td className="right mono">{v.act_disc_hh}</td>
                        <td className="right mono">{v.act_disc_part}</td>
                        <td className="right mono">{v.act_disc_unitized}</td>
                        <td className="right mono">{v.act_disc_motor}</td>
                        <td className="right mono">{v.act_disc_maffi}</td>
                        <td className="right mono" style={{ fontWeight: 700, background: "var(--bg-subtle)" }}>
                          {v.kpi.act_disc_total.toLocaleString("id-ID")}
                        </td>
                        <td className="right mono">{v.act_load_cbu}</td>
                        <td className="right mono">{v.act_load_truck}</td>
                        <td className="right mono">{v.act_load_hh}</td>
                        <td className="right mono">{v.act_load_part}</td>
                        <td className="right mono">{v.act_load_unitized}</td>
                        <td className="right mono">{v.act_load_motor}</td>
                        <td className="right mono">{v.act_load_maffi}</td>
                        <td className="right mono" style={{ fontWeight: 700, background: "var(--bg-subtle)" }}>
                          {v.kpi.act_load_total.toLocaleString("id-ID")}
                        </td>
                        <td className="right mono" style={{ fontWeight: 700, color: "var(--text-primary)" }}>
                          {v.kpi.act_grand_total.toLocaleString("id-ID")}
                        </td>
                        <td className="right mono">{formatDurationHM(v.kpi.bt_minutes)}</td>
                        <td className="right mono">{formatDurationHM(v.kpi.et_minutes)}</td>
                        <td className="right mono">{formatDurationHM(v.kpi.not_it_minutes)}</td>
                        <td className="right mono">{formatPercent(v.kpi.et_bt_ratio)}</td>
                        <td className="right mono" style={{ fontWeight: 700 }}>
                          {v.kpi.ush.toFixed(2)}
                        </td>
                        <td className="right mono">{formatPercent(v.kpi.bor, 2)}</td>
                      </>
                    )}
                  </tr>
                ))
              )}
            </tbody>
            {vessels.length > 0 && (
              <tfoot>
                <tr>
                  <td colSpan={3}>TOTAL ({tot.count} KAPAL)</td>
                  <td className="right mono">{tot.loa.toLocaleString("id-ID")}</td>
                  <td className="right mono">{tot.gt.toLocaleString("id-ID")}</td>
                  {(viewMode === "full" || viewMode === "schedule") && <td colSpan={12} />}
                  {(viewMode === "full" || viewMode === "cargo") && (
                    <>
                      <td className="right mono">{tot.disc_cbu.toLocaleString("id-ID")}</td>
                      <td className="right mono">{tot.disc_truck.toLocaleString("id-ID")}</td>
                      <td className="right mono">{tot.disc_hh.toLocaleString("id-ID")}</td>
                      <td className="right mono">{tot.disc_part.toLocaleString("id-ID")}</td>
                      <td className="right mono">{tot.disc_unitized.toLocaleString("id-ID")}</td>
                      <td className="right mono">{tot.disc_motor.toLocaleString("id-ID")}</td>
                      <td className="right mono">{tot.disc_maffi.toLocaleString("id-ID")}</td>
                      <td className="right mono">{tot.disc_total.toLocaleString("id-ID")}</td>
                      <td className="right mono">{tot.load_cbu.toLocaleString("id-ID")}</td>
                      <td className="right mono">{tot.load_truck.toLocaleString("id-ID")}</td>
                      <td className="right mono">{tot.load_hh.toLocaleString("id-ID")}</td>
                      <td className="right mono">{tot.load_part.toLocaleString("id-ID")}</td>
                      <td className="right mono">{tot.load_unitized.toLocaleString("id-ID")}</td>
                      <td className="right mono">{tot.load_motor.toLocaleString("id-ID")}</td>
                      <td className="right mono">{tot.load_maffi.toLocaleString("id-ID")}</td>
                      <td className="right mono">{tot.load_total.toLocaleString("id-ID")}</td>
                      <td className="right mono">{tot.grand_total.toLocaleString("id-ID")}</td>
                      <td className="right mono">{formatDurationHM(tot.bt_minutes)}</td>
                      <td className="right mono">{formatDurationHM(tot.et_minutes)}</td>
                      <td className="right mono">{formatDurationHM(tot.not_it_minutes)}</td>
                      <td className="right mono">-</td>
                      <td className="right mono">-</td>
                      <td className="right mono">{formatPercent(tot.total_bor, 2)}</td>
                    </>
                  )}
                </tr>
                <tr>
                  <td colSpan={3}>AVERAGE</td>
                  <td className="right mono">{avg.loa.toFixed(1)}</td>
                  <td className="right mono">{Math.round(avg.gt).toLocaleString("id-ID")}</td>
                  {(viewMode === "full" || viewMode === "schedule") && <td colSpan={12} />}
                  {(viewMode === "full" || viewMode === "cargo") && (
                    <>
                      <td className="right mono">{avg.disc_cbu.toFixed(1)}</td>
                      <td className="right mono">{avg.disc_truck.toFixed(1)}</td>
                      <td className="right mono">{avg.disc_hh.toFixed(1)}</td>
                      <td className="right mono">{avg.disc_part.toFixed(1)}</td>
                      <td className="right mono">{avg.disc_unitized.toFixed(1)}</td>
                      <td className="right mono">{avg.disc_motor.toFixed(1)}</td>
                      <td className="right mono">{avg.disc_maffi.toFixed(1)}</td>
                      <td className="right mono">{avg.disc_total.toFixed(1)}</td>
                      <td className="right mono">{avg.load_cbu.toFixed(1)}</td>
                      <td className="right mono">{avg.load_truck.toFixed(1)}</td>
                      <td className="right mono">{avg.load_hh.toFixed(1)}</td>
                      <td className="right mono">{avg.load_part.toFixed(1)}</td>
                      <td className="right mono">{avg.load_unitized.toFixed(1)}</td>
                      <td className="right mono">{avg.load_motor.toFixed(1)}</td>
                      <td className="right mono">{avg.load_maffi.toFixed(1)}</td>
                      <td className="right mono">{avg.load_total.toFixed(1)}</td>
                      <td className="right mono">{avg.grand_total.toFixed(1)}</td>
                      <td className="right mono">{formatDurationHM(avg.bt_minutes)}</td>
                      <td className="right mono">{formatDurationHM(avg.et_minutes)}</td>
                      <td className="right mono">{formatDurationHM(avg.not_it_minutes)}</td>
                      <td className="right mono">{formatPercent(avg.avg_et_bt)}</td>
                      <td className="right mono">{avg.avg_ush.toFixed(2)}</td>
                      <td className="right mono">{formatPercent(avg.total_bor, 2)}</td>
                    </>
                  )}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}

export default function SummaryPage() {
  return (
    <AppShell title="Rekap Bulanan (SUMMARY)">
      <SummaryContent />
    </AppShell>
  );
}
