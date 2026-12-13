"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import AppShell, { useAppContext } from "@/components/AppShell";
import { apiFetch } from "@/lib/client-auth";
import {
  IKT_DIVISIONS,
  MAJOR_LINE_GROUPS,
  MONTH_NAMES_ID,
  NEAR_MISS_STAGES,
  NEARMISS_BY_WHOM,
  NEARMISS_CATEGORIES,
  NearMissInput,
  NearMissRecord,
} from "@/lib/types";

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

function getStage(n: { followup_stage?: number; status?: string }): number {
  const s = Number(n.followup_stage);
  if (s >= 1 && s <= 5) return s;
  if (n.status === "CLOSED") return 5;
  if (n.status === "IN PROGRESS") return 3;
  return 1;
}

function StatusPill({ status }: { status: string }) {
  const s = status.toUpperCase();
  if (s === "CLOSED") return <span className="badge badge-success">● Selesai (PT IKT)</span>;
  if (s === "IN PROGRESS") return <span className="badge badge-warning">● Proses PT IKT</span>;
  return <span className="badge badge-danger">● Open</span>;
}

function StageMiniBar({ stage }: { stage: number }) {
  const s = Math.max(1, Math.min(5, stage));
  const info = NEAR_MISS_STAGES[s - 1] || NEAR_MISS_STAGES[0];
  const col = s === 5 ? "#10B981" : s >= 3 ? "#F59E0B" : "#E11D48";
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
        {[1, 2, 3, 4, 5].map((i) => (
          <span
            key={i}
            style={{
              display: "inline-block",
              height: 6,
              width: 18,
              borderRadius: 999,
              background: i <= s ? col : "var(--border)",
            }}
          />
        ))}
      </div>
      <span className="mono" style={{ fontSize: 12, fontWeight: 800, color: col }}>
        Tahap {s}/5 • {info.label}
      </span>
    </div>
  );
}

function NearMissContent() {
  const { year, month, canEditVessels } = useAppContext();
  const [items, setItems] = useState<NearMissRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"horizontal" | "vertical">("horizontal");
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState("");

  const [detailId, setDetailId] = useState<number | null>(null);
  const [editing, setEditing] = useState<(NearMissInput & { id?: number }) | null>(null);
  const [reportView, setReportView] = useState<NearMissRecord | null>(null);
  const [tlDt, setTlDt] = useState(() => new Date().toISOString().slice(0, 16).replace("T", " "));
  const [tlActor, setTlActor] = useState("HSSE PT IKT Tbk");
  const [tlNote, setTlNote] = useState("");

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/nearmiss?year=${year}&month=all`);
      if (res.ok) {
        const d = await res.json();
        setItems(d.items || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year]);

  const handleImportExcel = async (file: File | undefined) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("year", String(year));
    fd.append("month", String(selectedMonth || month));
    const res = await apiFetch("/api/import/nearmiss", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Gagal mengimpor file Excel Near-Miss.");
      return;
    }
    showNotice(`Berhasil mengimpor ${data.imported} laporan Near-Miss dari ${file.name}!`);
    await loadData();
  };

  const openNew = () => {
    const targetM = selectedMonth || month;
    const today = `${year}-${String(targetM).padStart(2, "0")}-01`;
    const mCount = items.filter((x) => x.period_month === targetM).length;
    setDetailId(null);
    setEditing({
      period_year: year,
      period_month: targetM,
      code: `NM-${year}${String(targetM).padStart(2, "0")}-${String(mCount + 1).padStart(2, "0")}`,
      vessel_name: "",
      voyage: "",
      shipping_line: "NYK LINE",
      period_text: `${(MONTH_NAMES_ID[targetM - 1] || "").toUpperCase()} ${year}`,
      reported_date: today,
      ld_area: "L/D",
      category: "Operational",
      by_whom: "IKT",
      found_by: "Port captain",
      description: "",
      comment: "",
      status: "OPEN",
      followup_stage: 1,
      constraint_note: "",
      ikt_division: IKT_DIVISIONS[0],
      ikt_pic: "Tim HSSE & RENDAL PT IKT Tbk",
      sla_date: today,
      closed_date: "",
      report_no: "",
      root_cause: "",
      corrective_action: "",
      preventive_action: "",
      before_photo: "",
      after_photo: "",
      timeline: [
        {
          dt: `${today} 09:00`,
          actor: "Port Captain / Pelayaran",
          status: "OPEN",
          note: "Laporan awal Near-Miss diterima.",
        },
      ],
    });
  };

  const handleSave = async () => {
    if (!editing) return;
    if (!editing.vessel_name.trim() || !editing.description.trim()) {
      alert("Nama kapal dan deskripsi temuan wajib diisi.");
      return;
    }
    const isUpdate = Boolean(editing.id);
    const res = await apiFetch(isUpdate ? `/api/nearmiss/${editing.id}` : "/api/nearmiss", {
      method: isUpdate ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editing),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      alert(err.error || "Gagal menyimpan data Near-Miss.");
      return;
    }
    setEditing(null);
    showNotice("Laporan & tindak lanjut PT IKT Tbk berhasil disimpan!");
    await loadData();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Hapus laporan Near-Miss ini?")) return;
    const res = await apiFetch(`/api/nearmiss/${id}`, { method: "DELETE" });
    if (res.ok) {
      setDetailId(null);
      showNotice("Laporan Near-Miss dihapus.");
      await loadData();
    }
  };

  const totalYear = items.length;
  const openYear = items.filter((n) => n.status === "OPEN").length;
  const progYear = items.filter((n) => n.status === "IN PROGRESS").length;
  const closedYear = items.filter((n) => n.status === "CLOSED").length;
  const constraintYear = items.filter((n) => (n.constraint_note || "").trim().length > 0).length;
  const rateYear = totalYear ? Math.round((closedYear / totalYear) * 100) : 100;

  const q = search.trim().toLowerCase();
  const filteredYear = items
    .filter((n) => {
      if (statusFilter === "CONSTRAINT") {
        if (!(n.constraint_note || "").trim()) return false;
      } else if (statusFilter !== "ALL" && n.status !== statusFilter) {
        return false;
      }
      if (
        q &&
        ![
          n.code,
          n.vessel_name,
          n.voyage,
          n.description,
          n.category,
          n.by_whom,
          n.ikt_division,
          n.constraint_note,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => a.period_month - b.period_month || b.reported_date.localeCompare(a.reported_date) || b.id - a.id);

  const monthBuckets = MONTH_NAMES_ID.map((mName, idx) => {
    const mNum = idx + 1;
    const allM = items.filter((n) => n.period_month === mNum);
    const visM = filteredYear.filter((n) => n.period_month === mNum);
    const closed = allM.filter((n) => n.status === "CLOSED").length;
    const prog = allM.filter((n) => n.status === "IN PROGRESS").length;
    const open = allM.filter((n) => n.status === "OPEN").length;
    const constraints = allM.filter((n) => (n.constraint_note || "").trim().length > 0).length;
    const pct = allM.length ? Math.round((closed / allM.length) * 100) : 0;
    const avgStage = allM.length
      ? Math.round((allM.reduce((s, x) => s + getStage(x), 0) / allM.length) * 10) / 10
      : 0;
    return {
      mNum,
      mName,
      short: mName.slice(0, 3).toUpperCase(),
      all: allM,
      visible: visM,
      total: allM.length,
      closed,
      prog,
      open,
      constraints,
      pct,
      avgStage,
    };
  });

  const activeBuckets = monthBuckets.filter((b) => b.visible.length > 0);
  const selectedBucket = selectedMonth ? monthBuckets[selectedMonth - 1] : null;
  const listReports = selectedBucket
    ? selectedBucket.visible
    : [...filteredYear].sort((a, b) => b.period_month - a.period_month || b.reported_date.localeCompare(a.reported_date));

  const detailItem = detailId ? items.find((x) => x.id === detailId) || null : null;

  const toggleMonth = (mNum: number) => {
    setSelectedMonth((prev) => (prev === mNum ? null : mNum));
  };

  return (
    <div style={{ maxWidth: 1480, margin: "0 auto" }}>
      <div className={reportView ? "no-print" : undefined}>
      <div className="page-header">
        <div>
          <h1>Track &amp; Trace Near-Miss Bulanan ({year})</h1>
          <p>
            Pengelompokan per bulan rapat, progres 5 tahap tindak lanjut PT Indonesia Kendaraan Terminal Tbk, serta monitoring kendala.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <div
            style={{
              display: "inline-flex",
              padding: 4,
              borderRadius: 10,
              background: "var(--bg-subtle)",
              border: "1px solid var(--border)",
              gap: 4,
            }}
          >
            <button
              type="button"
              className={`btn btn-sm ${viewMode === "horizontal" ? "btn-primary" : "btn-outline"}`}
              style={viewMode !== "horizontal" ? { border: "none", background: "transparent" } : undefined}
              onClick={() => setViewMode("horizontal")}
            >
              ━ Horizontal (Jan–Des)
            </button>
            <button
              type="button"
              className={`btn btn-sm ${viewMode === "vertical" ? "btn-primary" : "btn-outline"}`}
              style={viewMode !== "vertical" ? { border: "none", background: "transparent" } : undefined}
              onClick={() => setViewMode("vertical")}
            >
              ┃ Vertical (Zig-Zag)
            </button>
          </div>
          {canEditVessels && (
            <>
              <label className="btn btn-outline" style={{ cursor: "pointer" }}>
                <Upload size={15} />
                <span>Import Excel (.xlsx)</span>
                <input
                  type="file"
                  accept=".xlsx"
                  hidden
                  onChange={(e) => {
                    handleImportExcel(e.target.files?.[0]);
                    e.currentTarget.value = "";
                  }}
                />
              </label>
              <button type="button" className="btn btn-primary" onClick={openNew}>
                <Plus size={15} />
                <span>Laporan Baru</span>
              </button>
            </>
          )}
        </div>
      </div>

      {toast && (
        <div
          className="card"
          style={{
            padding: "10px 16px",
            marginBottom: 14,
            borderColor: "#10B981",
            background: "rgba(16,185,129,0.1)",
            fontWeight: 700,
            fontSize: 13,
          }}
        >
          ✓ {toast}
        </div>
      )}

      {/* COMPACT FILTER & YEARLY TRACK-AND-TRACE BAR */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div
          className="card-body"
          style={{
            padding: "12px 16px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            {[
              ["ALL", `Semua (${totalYear})`],
              ["OPEN", `Open (${openYear})`],
              ["IN PROGRESS", `Proses PT IKT (${progYear})`],
              ["CLOSED", `Closed (${closedYear})`],
              ["CONSTRAINT", `⚠ Ada Kendala (${constraintYear})`],
            ].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                className={`btn btn-sm ${statusFilter === val ? "btn-primary" : "btn-outline"}`}
                onClick={() => setStatusFilter(val)}
              >
                {lbl}
              </button>
            ))}
            <span className="badge badge-info mono">Closure {rateYear}%</span>
          </div>
          <div style={{ position: "relative", minWidth: 230 }}>
            <Search
              size={14}
              style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", opacity: 0.6 }}
            />
            <input
              className="input"
              style={{ paddingLeft: 30 }}
              placeholder="Cari kapal / kategori / kendala..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* MODE 1: HORIZONTAL LINE TIMELINE (JAN - DES) */}
      {viewMode === "horizontal" && (
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Timeline Rapat Bulanan Near-Miss — {year} (Horizontal Line)</div>
              <div className="card-sub">
                Klik bulan pada garis horizontal untuk memfokuskan Track &amp; Trace tindak lanjut dan kendala bulan tersebut.
              </div>
            </div>
            {selectedBucket && (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedMonth(null)}>
                Tampilkan Semua Bulan ({year})
              </button>
            )}
          </div>
          <div className="card-body">
            {loading ? (
              <div style={{ padding: 36, textAlign: "center", fontSize: 13 }}>Memuat data timeline...</div>
            ) : (
              <>
                <div style={{ overflowX: "auto", paddingBottom: 10 }}>
                  <div style={{ minWidth: 820, padding: "4px 6px" }}>
                    {/* TOP MILESTONE ARROWS */}
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
                        gap: 4,
                        alignItems: "end",
                        minHeight: 120,
                      }}
                    >
                      {monthBuckets.map((b, idx) => {
                        if (!b.total) return <div key={b.mNum} />;
                        const stemH = idx % 2 === 0 ? 44 : 18;
                        const arrowCol = b.constraints > 0 ? "#E11D48" : b.pct === 100 ? "#10B981" : "#0284C7";
                        return (
                          <div key={b.mNum} style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
                            <button
                              type="button"
                              onClick={() => toggleMonth(b.mNum)}
                              style={{
                                width: "100%",
                                padding: "6px 4px",
                                borderRadius: 10,
                                border: `1px solid ${b.constraints > 0 ? "rgba(225,29,72,0.5)" : "var(--border)"}`,
                                background: selectedMonth === b.mNum ? "rgba(2,132,199,0.14)" : "var(--bg-subtle)",
                                color: "var(--text-primary)",
                                cursor: "pointer",
                                fontSize: 12,
                              }}
                            >
                              <div style={{ fontWeight: 800 }}>Rapat {b.short}</div>
                              <div className="mono" style={{ fontWeight: 700, color: b.pct === 100 ? "#10B981" : "#0284C7", marginTop: 2 }}>
                                {b.closed}/{b.total} Tuntas
                              </div>
                              {b.constraints > 0 && (
                                <div style={{ fontWeight: 800, color: "#E11D48", marginTop: 2 }}>
                                  ⚠ {b.constraints} Kendala
                                </div>
                              )}
                            </button>
                            <div style={{ width: 2, height: stemH, background: arrowCol }} />
                            <div
                              style={{
                                width: 0,
                                height: 0,
                                borderLeft: "5px solid transparent",
                                borderRight: "5px solid transparent",
                                borderTop: `7px solid ${arrowCol}`,
                                marginBottom: 4,
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>

                    {/* CENTER 12-MONTH HORIZONTAL BAR */}
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
                        borderRadius: 12,
                        overflow: "hidden",
                        background: "#0F172A",
                        border: "1px solid rgba(148,163,184,0.3)",
                      }}
                    >
                      {monthBuckets.map((b, idx) => {
                        const isSel = selectedMonth === b.mNum;
                        const dotCol = !b.total
                          ? "rgba(148,163,184,0.25)"
                          : b.constraints > 0
                          ? "#F43F5E"
                          : b.pct === 100
                          ? "#10B981"
                          : "#F59E0B";
                        return (
                          <button
                            key={b.mNum}
                            type="button"
                            onClick={() => toggleMonth(b.mNum)}
                            style={{
                              padding: "12px 4px",
                              border: "none",
                              borderRight: idx < 11 ? "1px solid rgba(255,255,255,0.14)" : "none",
                              cursor: "pointer",
                              background: isSel
                                ? "linear-gradient(135deg,#2563EB,#0EA5E9)"
                                : b.total
                                ? "#1E293B"
                                : "#0F172A",
                              color: isSel || b.total ? "#FFFFFF" : "rgba(203,213,225,0.5)",
                              textAlign: "center",
                            }}
                          >
                            <div style={{ fontSize: 12, fontWeight: 800 }}>
                              {b.short}
                              {b.total ? ` (${b.total})` : ""}
                            </div>
                            <div
                              style={{
                                margin: "6px auto 0",
                                height: 4,
                                width: 38,
                                borderRadius: 999,
                                background: "rgba(255,255,255,0.16)",
                                overflow: "hidden",
                              }}
                            >
                              <div
                                style={{
                                  height: "100%",
                                  width: `${b.total ? Math.max(14, b.pct) : 0}%`,
                                  background: dotCol,
                                }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* BOTTOM DOT + STAGGERED VERTICAL STEMS */}
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
                        gap: 4,
                        alignItems: "start",
                        minHeight: 130,
                      }}
                    >
                      {monthBuckets.map((b, idx) => {
                        const stemH = idx % 2 === 1 ? 52 : 18;
                        const dotCol = !b.total
                          ? "var(--border)"
                          : b.constraints > 0
                          ? "#E11D48"
                          : b.pct === 100
                          ? "#10B981"
                          : "#F59E0B";
                        return (
                          <div key={b.mNum} style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 6, textAlign: "center" }}>
                            <span style={{ width: 10, height: 10, borderRadius: "50%", background: dotCol }} />
                            <div style={{ width: 2, height: stemH, background: dotCol }} />
                            <button
                              type="button"
                              onClick={() => toggleMonth(b.mNum)}
                              style={{
                                marginTop: 4,
                                background: "transparent",
                                border: "none",
                                cursor: "pointer",
                                fontSize: 12,
                                color: "var(--text)",
                                padding: 2,
                              }}
                            >
                              {b.total ? (
                                <>
                                  <div className="mono" style={{ fontWeight: 800 }}>{b.pct}% Selesai</div>
                                  <div style={{ color: "var(--muted)", marginTop: 1 }}>Tahap {b.avgStage}/5</div>
                                  <div style={{ fontWeight: 700, color: b.constraints > 0 ? "#E11D48" : "#10B981", marginTop: 1 }}>
                                    {b.constraints > 0 ? `Kendala (${b.constraints})` : "Lancar ✓"}
                                  </div>
                                </>
                              ) : (
                                <span style={{ color: "var(--muted)", opacity: 0.5 }}>—</span>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* SELECTED MONTH / ALL REPORTS LIST */}
                <div style={{ marginTop: 14, paddingTop: 16, borderTop: "1px solid var(--border)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <strong style={{ fontSize: 14 }}>
                        {selectedBucket ? `Rincian Rapat Bulan ${selectedBucket.mName} ${year}` : `Seluruh Laporan Near-Miss Tahun ${year}`}
                      </strong>
                      <span className="badge badge-info mono">{listReports.length} laporan</span>
                      {selectedBucket && (
                        <>
                          <span style={{ fontSize: 12.5, fontWeight: 700, color: "#10B981" }}>Selesai: {selectedBucket.closed}</span>
                          <span style={{ fontSize: 12.5, fontWeight: 700, color: "#F59E0B" }}>Proses: {selectedBucket.prog}</span>
                          <span style={{ fontSize: 12.5, fontWeight: 700, color: "#E11D48" }}>Open: {selectedBucket.open}</span>
                          {selectedBucket.constraints > 0 ? (
                            <span className="badge badge-danger">⚠ {selectedBucket.constraints} Kendala</span>
                          ) : (
                            <span className="badge badge-success">✓ Tanpa Kendala</span>
                          )}
                        </>
                      )}
                    </div>
                    <span style={{ fontSize: 12, color: "var(--muted)" }}>Klik laporan untuk membuka detail lengkap &amp; fitur pendukung</span>
                  </div>

                  {!listReports.length ? (
                    <div style={{ padding: 28, textAlign: "center", fontSize: 13, color: "var(--muted)", border: "1px dashed var(--border)", borderRadius: 12 }}>
                      Tidak ada laporan Near-Miss pada filter / bulan ini.
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      {listReports.map((n) => {
                        const stage = getStage(n);
                        const hasC = Boolean((n.constraint_note || "").trim());
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => setDetailId(n.id)}
                            style={{
                              width: "100%",
                              textAlign: "left",
                              padding: "14px 16px",
                              borderRadius: 12,
                              border: `1px solid ${hasC ? "rgba(225,29,72,0.45)" : "var(--border)"}`,
                              background: "var(--bg-subtle)",
                              color: "var(--text-primary)",
                              cursor: "pointer",
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                <span className="badge badge-info">{MONTH_NAMES_ID[(n.period_month || 1) - 1]}</span>
                                <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)" }}>{n.reported_date}</span>
                                <span className="badge badge-info mono">{n.code}</span>
                                <strong style={{ fontSize: 14, color: "var(--text-primary)" }}>{n.vessel_name}</strong>
                                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>V.{n.voyage}</span>
                                <span style={{ fontSize: 12, padding: "2px 8px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--bg-surface)", color: "var(--text-secondary)" }}>{n.category}</span>
                              </div>
                              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                <StatusPill status={n.status} />
                                <span style={{ fontSize: 12, fontWeight: 700, color: "var(--accent, #38bdf8)" }}>Detail →</span>
                              </div>
                            </div>
                            <p style={{ margin: "8px 0 10px", fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }}>{n.description}</p>
                            <div style={{ paddingTop: 8, borderTop: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                              <StageMiniBar stage={stage} />
                              {hasC ? (
                                <span style={{ fontSize: 12, fontWeight: 700, color: "#E11D48", background: "rgba(225,29,72,0.12)", padding: "3px 10px", borderRadius: 8 }}>
                                  ⚠ Kendala: {n.constraint_note}
                                </span>
                              ) : (
                                <span style={{ fontSize: 12, fontWeight: 700, color: "#10B981", background: "rgba(16,185,129,0.12)", padding: "3px 10px", borderRadius: 8 }}>
                                  ✓ Tanpa Kendala
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* MODE 2: VERTICAL LINE TIMELINE (ZIG-ZAG CENTER SPINE) */}
      {viewMode === "vertical" && (
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Timeline Rapat Bulanan Near-Miss — {year} (Vertical Zig-Zag)</div>
              <div className="card-sub">Dikelompokkan per bulan rapat pada sumbu tengah bernomor. Klik item laporan untuk membuka detail lengkap.</div>
            </div>
          </div>
          <div className="card-body">
            {loading ? (
              <div style={{ padding: 36, textAlign: "center", fontSize: 13 }}>Memuat data timeline...</div>
            ) : !activeBuckets.length ? (
              <div style={{ padding: 36, textAlign: "center", fontSize: 13, color: "var(--muted)" }}>
                Belum ada laporan Near-Miss yang sesuai filter pada tahun {year}.
              </div>
            ) : (
              <div className="nm-vertical-wrap">
                {/* Center Vertical Spine (Desktop) */}
                <div className="nm-vertical-spine" aria-hidden="true" />

                <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
                  {activeBuckets.map((b, idx) => {
                    const isOdd = idx % 2 === 0;
                    const milestoneCard = (
                      <div
                        style={{
                          borderRadius: 14,
                          padding: 16,
                          background: "linear-gradient(135deg,#2563EB,#0284C7)",
                          color: "#FFFFFF",
                          display: "flex",
                          flexDirection: "column",
                          gap: 10,
                          boxShadow: "0 12px 26px -10px rgba(37,99,235,0.45)",
                          border: "1px solid rgba(147,197,253,0.4)",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                          <strong style={{ fontSize: 13, letterSpacing: 0.4 }}>MILESTONE RAPAT: {b.mName.toUpperCase()} {year}</strong>
                          <span className="mono" style={{ fontSize: 12, fontWeight: 800, background: "rgba(255,255,255,0.2)", padding: "2px 10px", borderRadius: 999 }}>
                            {b.visible.length} Laporan
                          </span>
                        </div>
                        {b.visible.map((n) => {
                          const s = getStage(n);
                          const hasC = Boolean((n.constraint_note || "").trim());
                          return (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => setDetailId(n.id)}
                              style={{
                                width: "100%",
                                textAlign: "left",
                                padding: "10px 12px",
                                borderRadius: 10,
                                border: "1px solid rgba(255,255,255,0.22)",
                                background: "rgba(15,23,42,0.26)",
                                color: "#FFFFFF",
                                cursor: "pointer",
                              }}
                            >
                              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12.5, fontWeight: 800 }}>
                                <span className="mono">{n.code} • {n.vessel_name}</span>
                                <span style={{ color: n.status === "CLOSED" ? "#86EFAC" : n.status === "IN PROGRESS" ? "#FDE047" : "#FDA4AF" }}>
                                  Tahap {s}/5
                                </span>
                              </div>
                              <div style={{ fontSize: 12, opacity: 0.92, marginTop: 3 }}>{n.description}</div>
                              {hasC && (
                                <div style={{ marginTop: 6, fontSize: 12, fontWeight: 700, background: "rgba(225,29,72,0.88)", padding: "3px 8px", borderRadius: 6, display: "inline-block" }}>
                                  ⚠ Kendala: {n.constraint_note}
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );

                    const statsCard = (
                      <div
                        style={{
                          borderRadius: 14,
                          padding: 16,
                          border: "2px solid rgba(59,130,246,0.55)",
                          background: "var(--bg-subtle)",
                          display: "flex",
                          flexDirection: "column",
                          gap: 10,
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <strong style={{ fontSize: 13, color: "#38BDF8" }}>PERIODE RAPAT: {b.mName.toUpperCase()} {year}</strong>
                          <strong className="mono" style={{ fontSize: 13, color: b.pct === 100 ? "#10B981" : "#F59E0B" }}>
                            {b.pct}% Tuntas
                          </strong>
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, textAlign: "center" }}>
                          <div style={{ padding: 8, borderRadius: 10, border: "1px solid var(--border)", background: "var(--card-bg)" }}>
                            <div className="mono" style={{ fontWeight: 900, fontSize: 16, color: "#10B981" }}>{b.closed}</div>
                            <div style={{ fontSize: 12, color: "var(--muted)" }}>Selesai</div>
                          </div>
                          <div style={{ padding: 8, borderRadius: 10, border: "1px solid var(--border)", background: "var(--card-bg)" }}>
                            <div className="mono" style={{ fontWeight: 900, fontSize: 16, color: "#F59E0B" }}>{b.prog}</div>
                            <div style={{ fontSize: 12, color: "var(--muted)" }}>Proses</div>
                          </div>
                          <div style={{ padding: 8, borderRadius: 10, border: "1px solid var(--border)", background: "var(--card-bg)" }}>
                            <div className="mono" style={{ fontWeight: 900, fontSize: 16, color: "#E11D48" }}>{b.open}</div>
                            <div style={{ fontSize: 12, color: "var(--muted)" }}>Open</div>
                          </div>
                        </div>
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
                            <span style={{ color: "var(--muted)" }}>Rata-rata Track &amp; Trace</span>
                            <strong className="mono">Tahap {b.avgStage} / 5</strong>
                          </div>
                          <div style={{ height: 8, borderRadius: 999, background: "var(--border)", overflow: "hidden" }}>
                            <div style={{ height: "100%", width: `${b.pct}%`, background: b.pct === 100 ? "#10B981" : "#2563EB" }} />
                          </div>
                        </div>
                        <div style={{ fontSize: 12.5, fontWeight: 700, color: b.constraints > 0 ? "#E11D48" : "#10B981" }}>
                          {b.constraints > 0
                            ? `⚠ ${b.constraints} Laporan Terkendala — perlu bahasan rapat`
                            : "✓ Tindak lanjut bulan ini berjalan tanpa kendala"}
                        </div>
                      </div>
                    );

                    return (
                      <div key={b.mNum} className="nm-vertical-row">
                        <div>{isOdd ? milestoneCard : statsCard}</div>
                        <div style={{ display: "flex", justifyContent: "center", position: "relative", zIndex: 2 }}>
                          <div
                            className="mono"
                            style={{
                              width: 46,
                              height: 46,
                              borderRadius: "50%",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontWeight: 900,
                              fontSize: 16,
                              color: "#FFFFFF",
                              background: b.constraints > 0 ? "#E11D48" : b.pct === 100 ? "#10B981" : "#2563EB",
                              border: "4px solid var(--bg-surface)",
                              boxShadow: "0 6px 16px rgba(37,99,235,0.45)",
                            }}
                          >
                            {idx + 1}
                          </div>
                        </div>
                        <div>{isOdd ? statsCard : milestoneCard}</div>
                      </div>
                    );
                  })}
                </div>

                {/* BOTTOM SUMMARY BANNER ACROSS CENTER SPINE */}
                <div
                  style={{
                    position: "relative",
                    zIndex: 2,
                    marginTop: 22,
                    marginInline: "auto",
                    maxWidth: 680,
                    padding: "16px 20px",
                    borderRadius: 14,
                    textAlign: "center",
                    background: "linear-gradient(135deg,#1D4ED8,#0284C7)",
                    border: "1px solid rgba(147,197,253,0.45)",
                    boxShadow: "0 14px 28px -10px rgba(2,132,199,0.55)",
                    color: "#FFFFFF",
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.9, letterSpacing: 0.5 }}>
                    REKAP RAPAT NEAR-MISS TAHUN {year} • PT INDONESIA KENDARAAN TERMINAL Tbk
                  </div>
                  <div className="mono" style={{ fontSize: 15, fontWeight: 900, marginTop: 4 }}>
                    Total {totalYear} Laporan • Ditindaklanjuti {closedYear}/{totalYear} ({rateYear}%) • Kendala Aktif: {constraintYear}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* DETAIL MODAL */}
      {detailItem && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailId(null);
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 55,
            background: "rgba(15,23,42,0.72)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div className="card" style={{ width: "100%", maxWidth: 920, maxHeight: "90vh", overflowY: "auto", marginBottom: 0 }}>
            <div className="card-header">
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className="badge badge-info">Rapat {MONTH_NAMES_ID[(detailItem.period_month || 1) - 1]} {detailItem.period_year}</span>
                  <span className="badge badge-info mono">{detailItem.code}</span>
                  <strong style={{ fontSize: 17 }}>{detailItem.vessel_name} V.{detailItem.voyage}</strong>
                  <StatusPill status={detailItem.status} />
                </div>
                <div className="card-sub" style={{ marginTop: 4 }}>
                  {detailItem.shipping_line} • {detailItem.period_text} • Kategori: {detailItem.category} ({detailItem.ld_area}) • By Whom: {detailItem.by_whom}
                </div>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setDetailId(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {/* Supporting Action Toolbar */}
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, padding: 12, borderRadius: 10, background: "var(--bg-subtle)", border: "1px solid var(--border)" }}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {canEditVessels && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        setEditing({ ...detailItem, timeline: [...(detailItem.timeline || [])] });
                        setTlActor(detailItem.ikt_division || "HSSE PT IKT Tbk");
                      }}
                    >
                      <CheckCircle2 size={14} /> Update Tindak Lanjut &amp; Kendala
                    </button>
                  )}
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setReportView(detailItem)}>
                    <Printer size={14} /> Laporan Resmi PT IKT Tbk
                  </button>
                </div>
                {canEditVessels && (
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(detailItem.id)}>
                    <Trash2 size={14} /> Hapus
                  </button>
                )}
              </div>

              {/* 5-Stage Track & Trace + Constraint Callout */}
              <div style={{ padding: 14, borderRadius: 12, border: "1px solid var(--border)", background: "var(--bg-subtle)", display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12.5 }}>
                  <strong style={{ textTransform: "uppercase", letterSpacing: 0.4 }}>Track &amp; Trace Tahap Tindak Lanjut</strong>
                  <strong className="mono" style={{ color: getStage(detailItem) === 5 ? "#10B981" : "#0284C7" }}>
                    Tahap {getStage(detailItem)} dari 5 ({Math.round((getStage(detailItem) / 5) * 100)}%)
                  </strong>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8 }}>
                  {NEAR_MISS_STAGES.map((st) => {
                    const done = st.step <= getStage(detailItem);
                    const col = getStage(detailItem) === 5 ? "#10B981" : "#2563EB";
                    return (
                      <div key={st.step} style={{ textAlign: "center" }}>
                        <div style={{ height: 7, borderRadius: 999, background: done ? col : "var(--border)", marginBottom: 6 }} />
                        <div style={{ fontSize: 12, fontWeight: done ? 800 : 600, color: done ? "var(--text)" : "var(--muted)" }}>
                          {st.step}. {st.label}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {detailItem.constraint_note?.trim() ? (
                  <div style={{ padding: 12, borderRadius: 10, background: "rgba(225,29,72,0.1)", border: "1px solid rgba(225,29,72,0.38)", display: "flex", gap: 10, alignItems: "flex-start" }}>
                    <AlertTriangle size={18} color="#E11D48" style={{ flexShrink: 0, marginTop: 2 }} />
                    <div style={{ fontSize: 13 }}>
                      <div style={{ fontWeight: 800, color: "#E11D48" }}>KENDALA DALAM TINDAK LANJUT</div>
                      <div style={{ marginTop: 2 }}>{detailItem.constraint_note}</div>
                    </div>
                  </div>
                ) : (
                  <div style={{ padding: "8px 12px", borderRadius: 10, background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.3)", fontSize: 12.5, fontWeight: 700, color: "#10B981" }}>
                    ✓ Tidak ada kendala yang dilaporkan pada tindak lanjut ini.
                  </div>
                )}
              </div>

              {/* 2-Column Details */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14, fontSize: 13 }}>
                <div style={{ padding: 14, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-subtle)" }}>
                  <div style={{ fontWeight: 800, fontSize: 12, textTransform: "uppercase", color: "var(--muted)", marginBottom: 8 }}>
                    1. Laporan Temuan Pelayaran
                  </div>
                  <p style={{ margin: 0, lineHeight: 1.55 }}>{detailItem.description}</p>
                  {detailItem.comment && (
                    <p style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)", color: "var(--muted)", fontSize: 12.5 }}>
                      <strong>Masukan Pelayaran:</strong> {detailItem.comment}
                    </p>
                  )}
                  {detailItem.before_photo && (
                    <div style={{ marginTop: 12 }}>
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--text-muted)", marginBottom: 6 }}>
                        Foto Temuan (Before):
                      </div>
                      <div
                        style={{
                          borderRadius: 10,
                          border: "1px solid var(--border)",
                          background: "var(--bg-canvas)",
                          padding: 6,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <img
                          src={detailItem.before_photo}
                          alt="Foto Temuan (Before)"
                          style={{ width: "100%", maxHeight: 320, height: "auto", objectFit: "contain", borderRadius: 6, display: "block" }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div style={{ padding: 14, borderRadius: 10, border: "1px solid rgba(16,185,129,0.35)", background: "rgba(16,185,129,0.05)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, gap: 6, flexWrap: "wrap" }}>
                    <span style={{ fontWeight: 800, fontSize: 12, textTransform: "uppercase", color: "#10B981" }}>
                      2. Tindak Lanjut PT Indonesia Kendaraan Terminal Tbk
                    </span>
                    {detailItem.report_no && <span className="badge badge-info mono">No. BA: {detailItem.report_no}</span>}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 12.5, marginBottom: 10 }}>
                    <div><span style={{ color: "var(--muted)" }}>Divisi:</span> <strong>{detailItem.ikt_division || "-"}</strong></div>
                    <div><span style={{ color: "var(--muted)" }}>PIC:</span> <strong>{detailItem.ikt_pic || "-"}</strong></div>
                    <div><span style={{ color: "var(--muted)" }}>SLA:</span> <strong className="mono">{detailItem.sla_date || "-"}</strong></div>
                    <div><span style={{ color: "var(--muted)" }}>Selesai:</span> <strong className="mono" style={{ color: "#10B981" }}>{detailItem.closed_date || "Belum Closed"}</strong></div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingTop: 8, borderTop: "1px solid var(--border)", fontSize: 12.5 }}>
                    <div><strong>Akar Masalah:</strong> {detailItem.root_cause || "Belum diinput."}</div>
                    <div><strong style={{ color: "#10B981" }}>Tindakan Perbaikan:</strong> {detailItem.corrective_action || "Menunggu tindak lanjut PT IKT Tbk."}</div>
                    <div><strong style={{ color: "#0284C7" }}>Pencegahan:</strong> {detailItem.preventive_action || "-"}</div>
                  </div>
                  {detailItem.after_photo && (
                    <div style={{ marginTop: 12 }}>
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: "#10B981", marginBottom: 6 }}>
                        Foto Tindak Lanjut PT IKT (After):
                      </div>
                      <div
                        style={{
                          borderRadius: 10,
                          border: "1px solid rgba(16,185,129,0.35)",
                          background: "var(--bg-canvas)",
                          padding: 6,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <img
                          src={detailItem.after_photo}
                          alt="Foto Tindak Lanjut PT IKT (After)"
                          style={{ width: "100%", maxHeight: 320, height: "auto", objectFit: "contain", borderRadius: 6, display: "block" }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Per-Report Timeline */}
              <div>
                <div style={{ fontWeight: 800, fontSize: 12, textTransform: "uppercase", marginBottom: 10 }}>
                  3. Riwayat Timeline Penanganan ({(detailItem.timeline || []).length} Log)
                </div>
                <div style={{ position: "relative", paddingLeft: 22, display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ position: "absolute", left: 7, top: 8, bottom: 8, width: 2, background: "var(--border)" }} />
                  {(detailItem.timeline || []).map((ev, idx) => {
                    const dc = ev.status === "CLOSED" ? "#10B981" : ev.status === "IN PROGRESS" ? "#F59E0B" : "#E11D48";
                    return (
                      <div key={idx} style={{ position: "relative", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-subtle)", fontSize: 12.5 }}>
                        <span style={{ position: "absolute", left: -19, top: 13, width: 10, height: 10, borderRadius: "50%", background: dc }} />
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                          <span><strong className="mono">{ev.dt}</strong> • <strong>{ev.actor}</strong></span>
                          <strong style={{ color: dc }}>{ev.status}</strong>
                        </div>
                        <div style={{ marginTop: 4 }}>{ev.note}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDITOR MODAL */}
      {editing && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditing(null);
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 60,
            background: "rgba(15,23,42,0.74)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div className="card" style={{ width: "100%", maxWidth: 920, maxHeight: "90vh", overflowY: "auto", marginBottom: 0 }}>
            <div className="card-header">
              <div className="card-title">{editing.id ? `Update Tindak Lanjut (${editing.code})` : "Tambah Laporan Near-Miss Baru"}</div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(null)}><X size={16} /></button>
            </div>
            <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="form-grid">
                <div className="field">
                  <label>Bulan Rapat / Dilaporkan</label>
                  <select
                    className="select"
                    value={editing.period_month}
                    onChange={(e) => setEditing({ ...editing, period_month: Number(e.target.value) })}
                  >
                    {MONTH_NAMES_ID.map((mn, i) => (
                      <option key={mn} value={i + 1}>{mn} {editing.period_year}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Nama Kapal *</label>
                  <input className="input" value={editing.vessel_name} onChange={(e) => setEditing({ ...editing, vessel_name: e.target.value })} />
                </div>
                <div className="field">
                  <label>Voyage</label>
                  <input className="input" value={editing.voyage} onChange={(e) => setEditing({ ...editing, voyage: e.target.value })} />
                </div>
                <div className="field">
                  <label>Shipping Line</label>
                  <select className="select" value={editing.shipping_line} onChange={(e) => setEditing({ ...editing, shipping_line: e.target.value })}>
                    {MAJOR_LINE_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Tanggal Laporan</label>
                  <input type="date" className="input mono" value={editing.reported_date} onChange={(e) => setEditing({ ...editing, reported_date: e.target.value })} />
                </div>
                <div className="field">
                  <label>Area (L/D/Yard)</label>
                  <input className="input" value={editing.ld_area} onChange={(e) => setEditing({ ...editing, ld_area: e.target.value })} />
                </div>
                <div className="field">
                  <label>Kategori</label>
                  <select className="select" value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
                    {NEARMISS_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>By Whom</label>
                  <input className="input" list="dl-bywhom" value={editing.by_whom} onChange={(e) => setEditing({ ...editing, by_whom: e.target.value })} />
                  <datalist id="dl-bywhom">{NEARMISS_BY_WHOM.map((w) => <option key={w} value={w} />)}</datalist>
                </div>
                <div className="field">
                  <label>Found By</label>
                  <input className="input" value={editing.found_by} onChange={(e) => setEditing({ ...editing, found_by: e.target.value })} />
                </div>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label>Deskripsi Kejadian / Near-Miss *</label>
                  <textarea className="textarea" rows={3} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
                </div>
                <div className="field">
                  <label>Komentar / Masukan Pelayaran</label>
                  <textarea className="textarea" rows={3} value={editing.comment} onChange={(e) => setEditing({ ...editing, comment: e.target.value })} />
                </div>
              </div>

              <hr style={{ border: "none", borderTop: "1px solid var(--border)" }} />

              <div className="form-grid">
                <div className="field">
                  <label>Status Tindak Lanjut PT IKT Tbk</label>
                  <select
                    className="select"
                    value={editing.status}
                    onChange={(e) => {
                      const val = e.target.value as NearMissInput["status"];
                      const nextStage =
                        val === "CLOSED" ? 5 : val === "IN PROGRESS" ? Math.max(3, getStage(editing)) : 1;
                      setEditing({
                        ...editing,
                        status: val,
                        followup_stage: nextStage,
                        closed_date: val === "CLOSED" && !editing.closed_date ? new Date().toISOString().slice(0, 10) : editing.closed_date,
                      });
                    }}
                  >
                    <option value="OPEN">OPEN (Menunggu Tindak Lanjut)</option>
                    <option value="IN PROGRESS">IN PROGRESS (Sedang Diproses PT IKT)</option>
                    <option value="CLOSED">CLOSED (Tindak Lanjut Selesai)</option>
                  </select>
                </div>
                <div className="field">
                  <label>Tahap Track &amp; Trace (1–5)</label>
                  <select
                    className="select"
                    value={getStage(editing)}
                    onChange={(e) => {
                      const st = Number(e.target.value);
                      const nextStatus: NearMissInput["status"] =
                        st === 5 ? "CLOSED" : st >= 3 && editing.status === "OPEN" ? "IN PROGRESS" : editing.status;
                      setEditing({
                        ...editing,
                        followup_stage: st,
                        status: nextStatus,
                        closed_date: st === 5 && !editing.closed_date ? new Date().toISOString().slice(0, 10) : editing.closed_date,
                      });
                    }}
                  >
                    {NEAR_MISS_STAGES.map((s) => (
                      <option key={s.step} value={s.step}>
                        {s.step}. {s.label} — {s.desc}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Divisi PT IKT Tbk</label>
                  <select className="select" value={editing.ikt_division} onChange={(e) => setEditing({ ...editing, ikt_division: e.target.value })}>
                    {IKT_DIVISIONS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>PIC Penanggung Jawab PT IKT</label>
                  <input className="input" value={editing.ikt_pic} onChange={(e) => setEditing({ ...editing, ikt_pic: e.target.value })} />
                </div>
                <div className="field">
                  <label>Target SLA</label>
                  <input type="date" className="input mono" value={editing.sla_date} onChange={(e) => setEditing({ ...editing, sla_date: e.target.value })} />
                </div>
                <div className="field">
                  <label>Tanggal Selesai (Closed)</label>
                  <input type="date" className="input mono" value={editing.closed_date} onChange={(e) => setEditing({ ...editing, closed_date: e.target.value })} />
                </div>
                <div className="field">
                  <label>No. Berita Acara PT IKT</label>
                  <input className="input mono" placeholder="BA-HSSE/IKT/XI/2026/..." value={editing.report_no} onChange={(e) => setEditing({ ...editing, report_no: e.target.value })} />
                </div>
              </div>

              <div style={{ padding: 12, borderRadius: 10, border: "1px solid rgba(225,29,72,0.35)", background: "rgba(225,29,72,0.05)" }}>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label style={{ color: "#E11D48", fontWeight: 800 }}>⚠ Kendala dalam Tindak Lanjut (Kosongkan jika berjalan lancar)</label>
                  <textarea
                    className="textarea"
                    rows={2}
                    placeholder="Contoh: Menunggu pengiriman material dari vendor / menunggu slot lapangan kosong..."
                    value={editing.constraint_note || ""}
                    onChange={(e) => setEditing({ ...editing, constraint_note: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label>Akar Masalah (Root Cause)</label>
                  <textarea className="textarea" rows={3} value={editing.root_cause} onChange={(e) => setEditing({ ...editing, root_cause: e.target.value })} />
                </div>
                <div className="field">
                  <label>Tindakan Perbaikan (Corrective)</label>
                  <textarea className="textarea" rows={3} value={editing.corrective_action} onChange={(e) => setEditing({ ...editing, corrective_action: e.target.value })} />
                </div>
                <div className="field">
                  <label>Tindakan Pencegahan (Preventive)</label>
                  <textarea className="textarea" rows={3} value={editing.preventive_action} onChange={(e) => setEditing({ ...editing, preventive_action: e.target.value })} />
                </div>
              </div>

              <div className="form-grid">
                <div className="field" style={{ padding: 10, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-subtle)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <label>Foto Temuan (Before)</label>
                    {editing.before_photo && (
                      <button
                        type="button"
                        onClick={() => setEditing({ ...editing, before_photo: "" })}
                        style={{ background: "transparent", border: "none", color: "#FB7185", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                  {editing.before_photo && (
                    <div style={{ borderRadius: 8, background: "var(--bg-canvas)", border: "1px solid var(--border)", padding: 4, marginBottom: 6, display: "flex", justifyContent: "center" }}>
                      <img src={editing.before_photo} alt="Preview Before" style={{ width: "100%", maxHeight: 180, objectFit: "contain", borderRadius: 6 }} />
                    </div>
                  )}
                  <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>
                    <Upload size={14} /> {editing.before_photo ? "Ganti Foto Before ✓" : "Upload Foto Before"}
                    <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setEditing({ ...editing, before_photo: await readFileAsDataUrl(f) }); }} />
                  </label>
                </div>
                <div className="field" style={{ padding: 10, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-subtle)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <label>Foto Tindak Lanjut PT IKT (After)</label>
                    {editing.after_photo && (
                      <button
                        type="button"
                        onClick={() => setEditing({ ...editing, after_photo: "" })}
                        style={{ background: "transparent", border: "none", color: "#FB7185", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                  {editing.after_photo && (
                    <div style={{ borderRadius: 8, background: "var(--bg-canvas)", border: "1px solid var(--border)", padding: 4, marginBottom: 6, display: "flex", justifyContent: "center" }}>
                      <img src={editing.after_photo} alt="Preview After" style={{ width: "100%", maxHeight: 180, objectFit: "contain", borderRadius: 6 }} />
                    </div>
                  )}
                  <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>
                    <Upload size={14} /> {editing.after_photo ? "Ganti Foto After ✓" : "Upload Foto After"}
                    <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setEditing({ ...editing, after_photo: await readFileAsDataUrl(f) }); }} />
                  </label>
                </div>
              </div>

              {/* Timeline Log Builder */}
              <div style={{ padding: 12, borderRadius: 10, background: "var(--bg-subtle)", border: "1px solid var(--border)" }}>
                <div style={{ fontWeight: 800, fontSize: 12.5, marginBottom: 8 }}>Riwayat Timeline ({editing.timeline.length} Log)</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 10 }}>
                  {editing.timeline.map((ev, i) => (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 12.5, padding: "6px 10px", background: "var(--card-bg)", borderRadius: 8 }}>
                      <div><strong className="mono">{ev.dt}</strong> • <strong>{ev.actor}</strong> ({ev.status}): {ev.note}</div>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => setEditing({ ...editing, timeline: editing.timeline.filter((_, idx) => idx !== i) })}>✕</button>
                    </div>
                  ))}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 2fr auto", gap: 8 }}>
                  <input className="input mono" value={tlDt} onChange={(e) => setTlDt(e.target.value)} placeholder="YYYY-MM-DD HH:MM" />
                  <input className="input" value={tlActor} onChange={(e) => setTlActor(e.target.value)} placeholder="Unit / Pelaksana" />
                  <input className="input" value={tlNote} onChange={(e) => setTlNote(e.target.value)} placeholder="Catatan progres baru..." />
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      if (!tlNote.trim()) return;
                      setEditing({
                        ...editing,
                        timeline: [...editing.timeline, { dt: tlDt, actor: tlActor, status: editing.status, note: tlNote.trim() }],
                      });
                      setTlNote("");
                    }}
                  >
                    + Log
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>Batal</button>
                <button type="button" className="btn btn-primary" onClick={handleSave}>Simpan Laporan &amp; Tindak Lanjut</button>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* OFFICIAL PRINTABLE PT IKT TBK REPORT MODAL */}
      {reportView && (
        <div
          className="nm-print-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReportView(null);
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 65,
            background: "rgba(15,23,42,0.78)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div className="nm-print-sheet" style={{ background: "#fff", color: "#0f172a", borderRadius: 16, width: "100%", maxWidth: 880, maxHeight: "92vh", overflowY: "auto", padding: 28 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "2px solid #0f172a", paddingBottom: 14, marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 800, color: "#1d4ed8", letterSpacing: 1 }}>PT INDONESIA KENDARAAN TERMINAL Tbk (IPCC)</div>
                <h2 style={{ margin: "4px 0 0", fontSize: 20, fontWeight: 900 }}>LAPORAN TINDAK LANJUT NEAR-MISS OPERASIONAL</h2>
                <div style={{ fontSize: 12.5, color: "#475569", marginTop: 4 }}>
                  Rapat Bulan: <strong>{MONTH_NAMES_ID[(reportView.period_month || 1) - 1]} {reportView.period_year}</strong> • Kode: <strong className="mono">{reportView.code}</strong> • No. BA: <strong className="mono">{reportView.report_no || "DRAFT"}</strong>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }} className="no-print">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>Cetak / PDF</button>
                <button type="button" className="btn btn-outline btn-sm" style={{ background: "#ffffff", color: "#0f172a", borderColor: "#cbd5e1" }} onClick={() => setReportView(null)}>Tutup</button>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10, padding: 14, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, fontSize: 12.5, marginBottom: 14 }}>
              <div><div style={{ color: "#64748b" }}>Kapal / Voyage</div><strong>{reportView.vessel_name} V.{reportView.voyage}</strong></div>
              <div><div style={{ color: "#64748b" }}>Pelayaran / Periode</div><strong>{reportView.shipping_line} • {reportView.period_text}</strong></div>
              <div><div style={{ color: "#64748b" }}>Kategori / Area</div><strong>{reportView.category} ({reportView.ld_area})</strong></div>
              <div><div style={{ color: "#64748b" }}>Status &amp; Tahap</div><strong>{reportView.status} (Tahap {getStage(reportView)}/5)</strong></div>
              <div><div style={{ color: "#64748b" }}>Dilaporkan Oleh</div><strong>{reportView.found_by || "-"}</strong></div>
              <div><div style={{ color: "#64748b" }}>Pihak Terkait</div><strong>{reportView.by_whom || "-"}</strong></div>
              <div><div style={{ color: "#64748b" }}>Divisi / PIC PT IKT</div><strong>{reportView.ikt_division || "-"} — {reportView.ikt_pic || "-"}</strong></div>
              <div><div style={{ color: "#64748b" }}>SLA / Tgl Selesai</div><strong className="mono">{reportView.sla_date || "-"} / {reportView.closed_date || "Belum Closed"}</strong></div>
            </div>

            <div style={{ padding: 14, border: "1px solid #e2e8f0", borderRadius: 10, marginBottom: 12, fontSize: 13 }}>
              <strong>A. Uraian Kejadian Near-Miss &amp; Masukan Pelayaran</strong>
              <p style={{ margin: "6px 0" }}>{reportView.description}</p>
              {reportView.comment && <p style={{ margin: 0, color: "#475569" }}><strong>Catatan Pelayaran:</strong> {reportView.comment}</p>}
            </div>

            <div style={{ padding: 14, border: "1px solid #a7f3d0", background: "#ecfdf5", borderRadius: 10, marginBottom: 14, fontSize: 13, display: "flex", flexDirection: "column", gap: 6 }}>
              <strong style={{ color: "#065f46" }}>B. Analisis &amp; Tindak Lanjut PT Indonesia Kendaraan Terminal Tbk</strong>
              <div><strong>1. Akar Masalah:</strong> {reportView.root_cause || "-"}</div>
              <div><strong>2. Tindakan Perbaikan:</strong> {reportView.corrective_action || "-"}</div>
              <div><strong>3. Tindakan Pencegahan:</strong> {reportView.preventive_action || "-"}</div>
              <div><strong>4. Kendala Tindak Lanjut:</strong> {reportView.constraint_note?.trim() ? <span style={{ color: "#be123c", fontWeight: 700 }}>{reportView.constraint_note}</span> : "Tidak ada kendala (berjalan lancar)."}</div>
            </div>

            {/* C. LAMPIRAN FOTO DOKUMENTASI (BEFORE & AFTER — UTUH TANPA TERPOTONG) */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12, marginBottom: 14, breakInside: "avoid" }}>
              <div style={{ padding: 12, border: "1px solid #e2e8f0", borderRadius: 10, background: "#ffffff" }}>
                <div style={{ fontSize: 12.5, fontWeight: 800, color: "#334155", marginBottom: 8 }}>
                  C.1 Dokumentasi Temuan (Before)
                </div>
                {reportView.before_photo ? (
                  <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <img
                      src={reportView.before_photo}
                      alt="Dokumentasi Temuan (Before)"
                      style={{ width: "100%", maxHeight: 240, height: "auto", objectFit: "contain", borderRadius: 6, display: "block" }}
                    />
                  </div>
                ) : (
                  <div style={{ height: 120, borderRadius: 8, background: "#f1f5f9", color: "#94a3b8", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12 }}>
                    Belum ada foto Before
                  </div>
                )}
              </div>
              <div style={{ padding: 12, border: "1px solid #a7f3d0", borderRadius: 10, background: "#ffffff" }}>
                <div style={{ fontSize: 12.5, fontWeight: 800, color: "#065f46", marginBottom: 8 }}>
                  C.2 Dokumentasi Tindak Lanjut PT IKT (After)
                </div>
                {reportView.after_photo ? (
                  <div style={{ background: "#f8fafc", border: "1px solid #d1fae5", borderRadius: 8, padding: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <img
                      src={reportView.after_photo}
                      alt="Dokumentasi Tindak Lanjut PT IKT (After)"
                      style={{ width: "100%", maxHeight: 240, height: "auto", objectFit: "contain", borderRadius: 6, display: "block" }}
                    />
                  </div>
                ) : (
                  <div style={{ height: 120, borderRadius: 8, background: "#f1f5f9", color: "#94a3b8", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12 }}>
                    Belum ada foto After
                  </div>
                )}
              </div>
            </div>

            <div style={{ marginBottom: 6, fontSize: 12.5, fontWeight: 800, color: "#334155" }}>
              D. Timeline Kronologis Penanganan
            </div>
            <table className="data-table" style={{ marginBottom: 20 }}>
              <thead>
                <tr>
                  <th style={{ background: "#0f2942", color: "#ffffff" }}>Waktu</th>
                  <th style={{ background: "#0f2942", color: "#ffffff" }}>Pelaksana / Unit</th>
                  <th style={{ background: "#0f2942", color: "#ffffff" }}>Status</th>
                  <th style={{ background: "#0f2942", color: "#ffffff" }}>Uraian Progres</th>
                </tr>
              </thead>
              <tbody>
                {(reportView.timeline || []).map((ev, i) => (
                  <tr key={i} style={{ background: "#ffffff", color: "#0f172a" }}>
                    <td className="mono" style={{ color: "#0f172a" }}>{ev.dt}</td>
                    <td style={{ color: "#0f172a" }}>{ev.actor}</td>
                    <td style={{ color: "#0f172a" }}><strong>{ev.status}</strong></td>
                    <td style={{ color: "#0f172a" }}>{ev.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 20, textAlign: "center", fontSize: 12.5, paddingTop: 16, breakInside: "avoid" }}>
              <div><div>Dilaporkan Oleh,</div><div style={{ height: 54 }} /><div style={{ borderTop: "1px solid #94a3b8", paddingTop: 6, fontWeight: 700 }}>{reportView.found_by || "Port Captain / Pelayaran"}</div></div>
              <div><div>Ditindaklanjuti Oleh,</div><div style={{ height: 54 }} /><div style={{ borderTop: "1px solid #94a3b8", paddingTop: 6, fontWeight: 700 }}>{reportView.ikt_pic || "PIC HSSE PT IKT Tbk"}</div></div>
              <div><div>Diverifikasi &amp; Disetujui,</div><div style={{ height: 54 }} /><div style={{ borderTop: "1px solid #94a3b8", paddingTop: 6, fontWeight: 700 }}>Manager Operasi &amp; RENDAL PT IKT Tbk</div></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function NearMissPage() {
  return (
    <AppShell title="Track & Trace Near-Miss Bulanan">
      <NearMissContent />
    </AppShell>
  );
}
