"use client";

import { apiFetch } from "@/lib/client-auth";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppShell, { useAppContext } from "@/components/AppShell";
import { formatDurationHM, formatPercent } from "@/lib/kpi";
import type { MonthlyReportPayload } from "@/lib/reports";
import { MONTH_NAMES_ID } from "@/lib/types";

function PelayaranContent() {
  const { year, month } = useAppContext();
  const [report, setReport] = useState<MonthlyReportPayload | null>(null);
  const [loading, setLoading] = useState(true);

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
          Memuat rekap PELAYARAN {monthLabel} {year}...
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>
            Rekapitulasi per Pelayaran — {monthLabel} {year}
          </h1>
          <p>
            Pengganti sheet <strong>PELAYARAN</strong>. Otomatis mengelompokkan kapal sesuai
            mapping Flag di Master Referensi (termasuk grup <strong>OTHERS</strong>).
          </p>
        </div>
      </div>

      {report.pelayaran.map((grp) => (
        <div className="card" key={grp.group}>
          <div className="card-header">
            <div>
              <div className="card-title">
                PELAYARAN: {grp.group}{" "}
                <span className="badge badge-info" style={{ marginLeft: 8 }}>
                  {grp.vessels.length} Kapal
                </span>
              </div>
              <div className="card-sub">
                Target KSOP: <strong className="mono">{grp.ksop_target}</strong> • On Schedule:{" "}
                <strong className="mono">{grp.sandar_counts["ON SCHEDULE"] || 0}</strong> • Delay ETA:{" "}
                <strong className="mono">{grp.sandar_counts["DELAY ETA"] || 0}</strong>
              </div>
            </div>
            <div style={{ display: "flex", gap: 16, fontSize: 12.5 }}>
              <div>
                <span style={{ color: "#64748b" }}>Total Unit:</span>{" "}
                <strong className="mono">{grp.totals.grand_total.toLocaleString("id-ID")}</strong>
              </div>
              <div>
                <span style={{ color: "#64748b" }}>Avg ET/BT:</span>{" "}
                <strong className="mono">{formatPercent(grp.averages.avg_et_bt)}</strong>
              </div>
              <div>
                <span style={{ color: "#64748b" }}>Avg USH:</span>{" "}
                <strong className="mono">{grp.averages.avg_ush.toFixed(1)}</strong>
              </div>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="center">No</th>
                  <th>Nama Kapal / Voyage</th>
                  <th>Line Asli</th>
                  <th className="right">Bongkar</th>
                  <th className="right">Muat</th>
                  <th className="right">Total</th>
                  <th className="right">BT</th>
                  <th className="right">ET</th>
                  <th className="right">NOT+IT</th>
                  <th className="right">ET/BT</th>
                  <th className="right">USH</th>
                  <th className="right">BOR</th>
                  <th>Status Sandar</th>
                  <th>Status Tolak</th>
                </tr>
              </thead>
              <tbody>
                {grp.vessels.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="center" style={{ padding: 18, color: "#94a3b8" }}>
                      Tidak ada realisasi kapal untuk grup {grp.group} di bulan {monthLabel} {year}.
                    </td>
                  </tr>
                ) : (
                  grp.vessels.map((v, idx) => (
                    <tr key={v.id}>
                      <td className="center mono">{idx + 1}</td>
                      <td>
                        <Link
                          href={`/vessels/${v.id}`}
                          style={{ fontWeight: 600, color: "var(--accent)" }}
                        >
                          {v.vessel_name} ({v.voyage})
                        </Link>
                      </td>
                      <td>{v.shipping_line}</td>
                      <td className="right mono">{v.kpi.act_disc_total.toLocaleString("id-ID")}</td>
                      <td className="right mono">{v.kpi.act_load_total.toLocaleString("id-ID")}</td>
                      <td className="right mono" style={{ fontWeight: 700 }}>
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
                    </tr>
                  ))
                )}
              </tbody>
              {grp.vessels.length > 0 && (
                <tfoot>
                  <tr>
                    <td colSpan={3}>JUMLAH / RATA-RATA ({grp.group})</td>
                    <td className="right mono">{grp.totals.disc_total.toLocaleString("id-ID")}</td>
                    <td className="right mono">{grp.totals.load_total.toLocaleString("id-ID")}</td>
                    <td className="right mono">{grp.totals.grand_total.toLocaleString("id-ID")}</td>
                    <td className="right mono">{formatDurationHM(grp.totals.bt_minutes)}</td>
                    <td className="right mono">{formatDurationHM(grp.totals.et_minutes)}</td>
                    <td className="right mono">{formatDurationHM(grp.totals.not_it_minutes)}</td>
                    <td className="right mono">{formatPercent(grp.averages.avg_et_bt)}</td>
                    <td className="right mono">{grp.averages.avg_ush.toFixed(2)}</td>
                    <td className="right mono">{formatPercent(grp.totals.total_bor, 2)}</td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function PelayaranPage() {
  return (
    <AppShell title="Rekapitulasi per Pelayaran">
      <PelayaranContent />
    </AppShell>
  );
}
