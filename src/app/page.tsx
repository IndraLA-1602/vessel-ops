"use client";

import { apiFetch } from "@/lib/client-auth";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight, Plus, Presentation, ShieldAlert } from "lucide-react";
import AppShell, { useAppContext } from "@/components/AppShell";
import BerthOpsCenter from "@/components/BerthOpsCenter";
import { ExcelKegiatanChart, ExcelLineChart } from "@/components/ExcelCharts";
import { formatDurationHM, formatPercent } from "@/lib/kpi";
import type { MonthlyReportPayload } from "@/lib/reports";
import { MAJOR_LINE_GROUPS, MONTH_NAMES_ID } from "@/lib/types";

function DashboardContent() {
  const { year, month, canEditVessels } = useAppContext();
  const [report, setReport] = useState<MonthlyReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>("ALL");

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
          Memuat data analitik {monthLabel} {year}...
        </div>
      </div>
    );
  }

  const selectedGroup =
    activeTab === "ALL"
      ? null
      : report.pelayaran.find((p) => p.group === activeTab) || null;

  const totals = selectedGroup ? selectedGroup.totals : report.summary_totals;
  const averages = selectedGroup ? selectedGroup.averages : report.summary_averages;
  const sandarMap = selectedGroup ? selectedGroup.sandar_counts : report.sandar_totals;
  const tolakMap = selectedGroup ? selectedGroup.tolak_counts : report.tolak_totals;
  const ksopTarget = selectedGroup ? selectedGroup.ksop_target : 140;

  const onScheduleSandar =
    (sandarMap["ON SCHEDULE"] || 0) + (sandarMap["LEBIH CEPAT"] || 0);
  const onSchedulePct = totals.count > 0 ? onScheduleSandar / totals.count : 0;

  const activeVessels = selectedGroup ? selectedGroup.vessels : report.vessels;

  // Excel-faithful chart datasets (KEGIATAN 3-bar + data table, dedicated U/S/H & ET/BT)
  const kegiatanItems =
    activeTab === "ALL"
      ? report.pelayaran.map((p) => ({
          name: p.group,
          disc: p.totals.disc_total,
          load: p.totals.load_total,
          total: p.totals.grand_total,
        }))
      : (selectedGroup?.vessels || []).map((v) => ({
          name: `${v.vessel_name}. ${v.voyage}`,
          disc: v.kpi.act_disc_total,
          load: v.kpi.act_load_total,
          total: v.kpi.act_grand_total,
        }));

  const metricItems =
    activeTab === "ALL"
      ? report.pelayaran.map((p) => ({
          name: p.group,
          ush: Number(p.averages.avg_ush.toFixed(1)),
          etbt: Number((p.averages.avg_et_bt * 100).toFixed(1)),
        }))
      : (selectedGroup?.vessels || []).map((v) => ({
          name: `${v.vessel_name}. ${v.voyage}`,
          ush: Number(v.kpi.ush.toFixed(1)),
          etbt: Number((v.kpi.et_bt_ratio * 100).toFixed(1)),
        }));

  const dailyArr = selectedGroup ? selectedGroup.daily_eta : report.daily_totals;
  const dailyChartData = dailyArr.map((cnt, idx) => ({
    day: String(idx + 1),
    Kapal: cnt,
  }));

  const sandarChartData = Object.entries(sandarMap).map(([name, value]) => ({
    name,
    Jumlah: value,
  }));

  const tolakChartData = Object.entries(tolakMap)
    .filter(([, v]) => v > 0)
    .map(([name, value]) => ({
      name,
      Jumlah: value,
    }));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>
            Dashboard Operasional RENDAL — {monthLabel} {year}
          </h1>
          <p>
            Analitik real-time dari <strong className="mono">{report.vessels.length}</strong> kapal realisasi bulan ini — grafik kinerja standar Excel, monitor Near-Miss HSSE, &amp; notulensi rapat PT IKT Tbk.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link href="/nearmiss" className="btn btn-outline">
            <ShieldAlert size={15} />
            <span>Near-Miss &amp; HSSE</span>
          </Link>
          <Link href="/ppt" className="btn btn-outline">
            <Presentation size={15} />
            <span>Studio PPT</span>
          </Link>
          <Link href="/vessels" className="btn btn-outline">
            <span>Sheet Kapal</span>
            <ArrowRight size={15} />
          </Link>
          {canEditVessels && (
            <Link href="/vessels/new" className="btn btn-primary">
              <Plus size={15} />
              <span>Tambah Kapal</span>
            </Link>
          )}
        </div>
      </div>

      {/* Executive Berth Allocation Kade Map + 7-Category Cargo Breakdown + HSSE Strip */}
      <BerthOpsCenter
        vessels={activeVessels.length ? activeVessels : report.vessels}
        allMonthVessels={report.vessels}
        year={year}
        month={month}
        activeTab={activeTab}
      />

      {/* Tab Bar: Semua Pelayaran + 7 Shipping Line Groups */}
      <div className="tab-bar" role="tablist">
        <button
          role="tab"
          aria-selected={activeTab === "ALL"}
          className={`tab-btn ${activeTab === "ALL" ? "active" : ""}`}
          onClick={() => setActiveTab("ALL")}
        >
          Semua Pelayaran ({report.vessels.length})
        </button>
        {MAJOR_LINE_GROUPS.map((g) => {
          const cnt = report.pelayaran.find((p) => p.group === g)?.totals.count || 0;
          return (
            <button
              key={g}
              role="tab"
              aria-selected={activeTab === g}
              className={`tab-btn ${activeTab === g ? "active" : ""}`}
              onClick={() => setActiveTab(g)}
            >
              {g} ({cnt})
            </button>
          );
        })}
      </div>

      {/* Executive KPI Strip (Symmetrical 3x2) */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Vessel Calls</div>
          <div className="kpi-value mono">{totals.count}</div>
          <div className="kpi-sub">
            Total GT: <span className="mono">{totals.gt.toLocaleString("id-ID")}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Total Throughput</div>
          <div className="kpi-value mono">{totals.grand_total.toLocaleString("id-ID")}</div>
          <div className="kpi-sub">
            Bongkar <strong className="mono">{totals.disc_total.toLocaleString("id-ID")}</strong> •
            Muat <strong className="mono">{totals.load_total.toLocaleString("id-ID")}</strong>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Rata-rata USH</div>
          <div
            className="kpi-value mono"
            style={{ color: averages.avg_ush >= ksopTarget ? "var(--success)" : "var(--warning)" }}
          >
            {averages.avg_ush.toFixed(1)}
          </div>
          <div className="kpi-sub">
            Target KSOP: <strong className="mono">{ksopTarget}</strong> unit/jam
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Rata-rata ET / BT</div>
          <div className="kpi-value mono">{formatPercent(averages.avg_et_bt)}</div>
          <div className="kpi-sub">
            ET {formatDurationHM(totals.et_minutes)} / BT {formatDurationHM(totals.bt_minutes)}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Total BOR</div>
          <div className="kpi-value mono">{formatPercent(totals.total_bor, 2)}</div>
          <div className="kpi-sub">
            Basis {report.days_in_month} hari ({report.days_in_month * 24} jam) • KSOP 70%
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Ketepatan Sandar</div>
          <div className="kpi-value mono">{formatPercent(onSchedulePct, 0)}</div>
          <div className="kpi-sub">
            On Sch: <strong>{sandarMap["ON SCHEDULE"] || 0}</strong> • Delay ETA:{" "}
            <strong>{sandarMap["DELAY ETA"] || 0}</strong>
          </div>
        </div>
      </div>

      {totals.count === 0 ? (
        <div className="card">
          <div className="card-body" style={{ textAlign: "center", padding: 48 }}>
            <div style={{ fontSize: 15, fontWeight: 600, color: "var(--text-primary)" }}>
              Belum ada realisasi kapal untuk {activeTab === "ALL" ? `${monthLabel} ${year}` : `${activeTab} pada ${monthLabel} ${year}`}
            </div>
            <p style={{ color: "var(--text-muted)", marginTop: 6, marginBottom: 16 }}>
              Tambahkan data kunjungan kapal untuk mulai melihat grafik kinerja otomatis.
            </p>
            {canEditVessels && (
              <Link href="/vessels/new" className="btn btn-primary">
                <Plus size={15} />
                <span>Input Kapal Baru</span>
              </Link>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* EXCEL-FAITHFUL CHART 1: KEGIATAN (3 BARS + ALIGNED DATA TABLE) */}
          <ExcelKegiatanChart
            items={kegiatanItems}
            title={activeTab === "ALL" ? "KEGIATAN — SEMUA PELAYARAN" : `KEGIATAN — ${activeTab}`}
          />

          {/* THEME-ADAPTIVE CHARTS 2 & 3: DEDICATED U/S/H & ET/BT LUMINOUS SPLINE CHARTS */}
          <div className="grid-2">
            <ExcelLineChart
              title="U/S/H"
              items={metricItems}
              field="ush"
              seriesName="USH"
              lineColor="var(--nx-line1)"
              ksopVal={ksopTarget}
            />
            <ExcelLineChart
              title="ET/BT"
              items={metricItems}
              field="etbt"
              seriesName="ET/BT"
              lineColor="var(--nx-line2)"
              ksopVal={70}
              unit="%"
              fixedMax={80}
            />
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">Sebaran Kedatangan Kapal Harian (Tgl 1–{report.days_in_month})</div>
                  <div className="card-sub">
                    Distribusi harian berdasarkan ETA/ATB pada bulan {monthLabel} {year}
                  </div>
                </div>
              </div>
              <div className="card-body" style={{ height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyChartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                    <Tooltip
                      contentStyle={{
                        background: "var(--bg-surface)",
                        border: "1px solid var(--border-strong)",
                        borderRadius: 10,
                        color: "var(--text-primary)",
                        fontSize: 12,
                      }}
                      cursor={{ fill: "rgba(56, 189, 248, 0.1)" }}
                    />
                    <Bar dataKey="Kapal" fill="var(--nx-bar1)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">Ketepatan Jadwal Sandar &amp; Tolak Kapal</div>
                  <div className="card-sub">Perbandingan On Schedule, Lebih Cepat, dan Delay</div>
                </div>
              </div>
              <div className="card-body">
                <div className="grid-2" style={{ gap: 16 }}>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-primary)", marginBottom: 8 }}>
                      STATUS SANDAR
                    </div>
                    <table className="data-table">
                      <tbody>
                        {sandarChartData.map((row) => (
                          <tr key={row.name}>
                            <td>{row.name}</td>
                            <td className="right mono" style={{ fontWeight: 700 }}>
                              {row.Jumlah}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-primary)", marginBottom: 8 }}>
                      STATUS TOLAK
                    </div>
                    <table className="data-table">
                      <tbody>
                        {tolakChartData.length === 0 ? (
                          <tr>
                            <td style={{ color: "var(--text-muted)" }}>Belum ada data</td>
                          </tr>
                        ) : (
                          tolakChartData.map((row) => (
                            <tr key={row.name}>
                              <td>{row.name}</td>
                              <td className="right mono" style={{ fontWeight: 700 }}>
                                {row.Jumlah}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {activeTab === "ALL" && (
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      flexWrap: "wrap",
                      marginTop: 14,
                      paddingTop: 12,
                      borderTop: "1px solid var(--border)",
                    }}
                  >
                    {report.weekly_totals.map((w) => (
                      <div
                        key={w.week}
                        style={{
                          background: "var(--bg-subtle)",
                          border: "1px solid var(--border)",
                          padding: "6px 10px",
                          borderRadius: 6,
                          fontSize: 11.5,
                        }}
                      >
                        <span style={{ color: "var(--text-muted)" }}>{w.label}:</span>{" "}
                        <strong className="mono">{w.count} kapal</strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Drill-down table when a specific shipping line tab is selected */}
          {selectedGroup && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  Daftar Kapal {selectedGroup.group} — {monthLabel} {year}
                </div>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>No</th>
                      <th>Nama Kapal / Voyage</th>
                      <th>ATB</th>
                      <th>ATD</th>
                      <th className="right">Bongkar</th>
                      <th className="right">Muat</th>
                      <th className="right">Total</th>
                      <th className="right">BT</th>
                      <th className="right">ET</th>
                      <th className="right">ET/BT</th>
                      <th className="right">USH</th>
                      <th>Sandar</th>
                      <th>Tolak</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedGroup.vessels.map((v, i) => (
                      <tr key={v.id}>
                        <td className="mono">{i + 1}</td>
                        <td>
                          <Link
                            href={`/vessels/${v.id}`}
                            style={{ fontWeight: 600, color: "var(--accent)" }}
                          >
                            {v.vessel_name} ({v.voyage})
                          </Link>
                        </td>
                        <td className="mono">
                          {v.atb_date} {v.atb_time}
                        </td>
                        <td className="mono">
                          {v.atd_date} {v.atd_time}
                        </td>
                        <td className="right mono">{v.kpi.act_disc_total.toLocaleString("id-ID")}</td>
                        <td className="right mono">{v.kpi.act_load_total.toLocaleString("id-ID")}</td>
                        <td className="right mono" style={{ fontWeight: 700 }}>
                          {v.kpi.act_grand_total.toLocaleString("id-ID")}
                        </td>
                        <td className="right mono">{formatDurationHM(v.kpi.bt_minutes)}</td>
                        <td className="right mono">{formatDurationHM(v.kpi.et_minutes)}</td>
                        <td className="right mono">{formatPercent(v.kpi.et_bt_ratio)}</td>
                        <td className="right mono" style={{ fontWeight: 700 }}>
                          {v.kpi.ush.toFixed(1)}
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              v.status_sandar.includes("DELAY")
                                ? "badge-warning"
                                : "badge-success"
                            }`}
                          >
                            {v.status_sandar}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              v.status_tolak.includes("DELAY")
                                ? "badge-danger"
                                : "badge-info"
                            }`}
                          >
                            {v.status_tolak}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AppShell title="Dashboard Operasional RENDAL">
      <DashboardContent />
    </AppShell>
  );
}
