"use client";

import { apiFetch } from "@/lib/client-auth";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import AppShell, { useAppContext } from "@/components/AppShell";
import { formatDurationHM, formatPercent } from "@/lib/kpi";
import { MAJOR_LINE_GROUPS, MONTH_NAMES_ID, VesselCallWithKPI } from "@/lib/types";

function VesselsListContent() {
  const { year, month, canEditVessels } = useAppContext();
  const [vessels, setVessels] = useState<VesselCallWithKPI[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [lineFilter, setLineFilter] = useState("ALL");

  const loadVessels = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/vessels?year=${year}&month=${month}`);
      const data = await res.json();
      setVessels(data.vessels || []);
    } finally {
      setLoading(false);
    }
  }, [year, month]);

  useEffect(() => {
    loadVessels();
  }, [loadVessels]);

  const handleDelete = async (v: VesselCallWithKPI) => {
    if (!confirm(`Hapus sheet kapal "${v.vessel_name} (${v.voyage})"?`)) return;
    const res = await apiFetch(`/api/vessels/${v.id}`, { method: "DELETE" });
    if (res.ok) {
      loadVessels();
    } else {
      const data = await res.json();
      alert(data.error || "Gagal menghapus data.");
    }
  };

  const filtered = vessels.filter((v) => {
    const matchLine = lineFilter === "ALL" || v.kpi.flag_group === lineFilter;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      v.vessel_name.toLowerCase().includes(q) ||
      v.voyage.toLowerCase().includes(q) ||
      v.shipping_line.toLowerCase().includes(q) ||
      v.shipping_agent.toLowerCase().includes(q);
    return matchLine && matchQ;
  });

  const monthLabel = MONTH_NAMES_ID[month - 1] || String(month);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>
            Sheet Kapal Realisasi — {monthLabel} {year}
          </h1>
          <p>
            Daftar kapal terbentuk dinamis sesuai kapal yang aktif berkegiatan di bulan ini (
            <strong className="mono">{vessels.length}</strong> sheet kapal).
          </p>
        </div>
        {canEditVessels && (
          <Link id="btn-add-vessel" href="/vessels/new" className="btn btn-primary">
            <Plus size={15} />
            <span>Tambah Sheet Kapal</span>
          </Link>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", flex: 1 }}>
            <div style={{ position: "relative", minWidth: 260, flex: "1 1 260px", maxWidth: 380 }}>
              <Search
                size={15}
                style={{
                  position: "absolute",
                  left: 10,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "#64748b",
                }}
              />
              <input
                type="text"
                className="input"
                style={{ paddingLeft: 32 }}
                placeholder="Cari nama kapal, voyage, pelayaran, agen..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="select"
              style={{ width: 180 }}
              value={lineFilter}
              onChange={(e) => setLineFilter(e.target.value)}
            >
              <option value="ALL">Semua Grup Pelayaran</option>
              {MAJOR_LINE_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div style={{ fontSize: 12.5, color: "#64748b" }}>
            Menampilkan <strong className="mono">{filtered.length}</strong> dari{" "}
            <strong className="mono">{vessels.length}</strong> kapal
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th className="center">No</th>
                <th>Nama Kapal / Voyage</th>
                <th>Pelayaran / Agen</th>
                <th>Dermaga & Kade</th>
                <th>ATB → ATD</th>
                <th className="right">Bongkar</th>
                <th className="right">Muat</th>
                <th className="right">Total</th>
                <th className="right">BT / ET</th>
                <th className="right">ET/BT</th>
                <th className="right">USH</th>
                <th>Status</th>
                <th className="center">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={13} className="center" style={{ padding: 36, color: "#64748b" }}>
                    Memuat daftar kapal...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={13} className="center" style={{ padding: 36, color: "#64748b" }}>
                    Tidak ada sheet kapal untuk periode {monthLabel} {year}.
                  </td>
                </tr>
              ) : (
                filtered.map((v, idx) => (
                  <tr key={v.id}>
                    <td className="center mono">{idx + 1}</td>
                    <td>
                      <Link
                        href={`/vessels/${v.id}`}
                        style={{ fontWeight: 700, color: "var(--text-primary)", display: "block" }}
                      >
                        {v.vessel_name}
                      </Link>
                      <span className="mono" style={{ fontSize: 11.5, color: "#64748b" }}>
                        Voy. {v.voyage || "-"} • LOA {v.loa}m • GT {v.gt.toLocaleString("id-ID")}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{v.shipping_line || "-"}</div>
                      <div style={{ fontSize: 11.5, color: "#64748b" }}>
                        {v.shipping_agent || "-"} ({v.kpi.flag_group})
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{v.berth_name || "-"}</div>
                      <div className="mono" style={{ fontSize: 11.5, color: "#64748b" }}>
                        {v.berth_side} {v.start_kade}–{v.end_kade}m
                      </div>
                    </td>
                    <td className="mono" style={{ fontSize: 11.5 }}>
                      <div>
                        {v.atb_date || "-"} {v.atb_time || ""}
                      </div>
                      <div style={{ color: "#64748b" }}>
                        → {v.atd_date || "-"} {v.atd_time || ""}
                      </div>
                    </td>
                    <td className="right mono">{v.kpi.act_disc_total.toLocaleString("id-ID")}</td>
                    <td className="right mono">{v.kpi.act_load_total.toLocaleString("id-ID")}</td>
                    <td className="right mono" style={{ fontWeight: 700 }}>
                      {v.kpi.act_grand_total.toLocaleString("id-ID")}
                    </td>
                    <td className="right mono" style={{ fontSize: 11.5 }}>
                      <div>{formatDurationHM(v.kpi.bt_minutes)}</div>
                      <div style={{ color: "#0f766e" }}>{formatDurationHM(v.kpi.et_minutes)}</div>
                    </td>
                    <td className="right mono">{formatPercent(v.kpi.et_bt_ratio)}</td>
                    <td
                      className="right mono"
                      style={{
                        fontWeight: 700,
                        color: v.kpi.ush >= v.kpi.ksop_target ? "var(--success)" : "var(--warning)",
                      }}
                    >
                      {v.kpi.ush.toFixed(1)}
                    </td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        <span
                          className={`badge ${
                            v.status_sandar.includes("DELAY") || v.status_sandar.includes("ANTRI")
                              ? "badge-warning"
                              : "badge-success"
                          }`}
                        >
                          {v.status_sandar}
                        </span>
                        <span
                          className={`badge ${
                            v.status_tolak.includes("DELAY") ? "badge-danger" : "badge-neutral"
                          }`}
                        >
                          {v.status_tolak}
                        </span>
                      </div>
                    </td>
                    <td className="center">
                      <div style={{ display: "inline-flex", gap: 6 }}>
                        <Link
                          href={`/vessels/${v.id}`}
                          className="btn btn-outline btn-sm"
                          title={canEditVessels ? "Buka & Edit Sheet Kapal" : "Lihat Sheet Kapal"}
                        >
                          {canEditVessels ? <Pencil size={13} /> : <Eye size={13} />}
                          <span>{canEditVessels ? "Edit" : "Lihat"}</span>
                        </Link>
                        {canEditVessels && (
                          <button
                            className="btn btn-outline btn-sm"
                            style={{ color: "var(--danger)", borderColor: "#fecdd3" }}
                            onClick={() => handleDelete(v)}
                            title="Hapus"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function VesselsPage() {
  return (
    <AppShell title="Daftar Sheet Kapal Dinamis">
      <VesselsListContent />
    </AppShell>
  );
}
