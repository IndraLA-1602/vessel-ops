"use client";

import { apiFetch } from "@/lib/client-auth";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Printer, Save, Trash2 } from "lucide-react";
import { useAppContext } from "./AppShell";
import {
  computeVesselKPI,
  formatDurationHM,
  formatPercent,
} from "@/lib/kpi";
import {
  CARGO_CATEGORIES,
  MasterActivity,
  MasterStatus,
  MasterVessel,
  MONTH_NAMES_ID,
  ShippingLineGroup,
  VesselCallInput,
} from "@/lib/types";

function makeEmptyVessel(year: number, month: number): VesselCallInput {
  const ym = `${year}-${String(month).padStart(2, "0")}-01`;
  return {
    period_year: year,
    period_month: month,
    meeting_date: ym,
    realization_date: ym,
    vessel_name: "",
    voyage: "",
    shipping_line: "",
    shipping_agent: "",
    loa: 0,
    gt: 0,
    eta_month_date: null,
    eta_month_time: null,
    eta_2w_date: null,
    eta_2w_time: null,
    eta_date: ym,
    eta_time: "08:00",
    eta_daily_date: null,
    eta_daily_time: null,
    etb_date: ym,
    etb_time: "09:00",
    ets_date: ym,
    ets_time: "10:00",
    etc_date: ym,
    etc_time: "22:00",
    etd_date: ym,
    etd_time: "23:00",
    rpkop_date: null,
    rpkop_time: null,
    ata_date: ym,
    ata_time: "08:00",
    atb_date: ym,
    atb_time: "09:00",
    ats_date: ym,
    ats_time: "10:00",
    atc_date: ym,
    atc_time: "22:00",
    atd_date: ym,
    atd_time: "23:00",
    berth_name: "TPT II",
    berth_side: "KANAN",
    start_kade: 0,
    end_kade: 0,
    ex_vessel: "",
    stevedoring: "",
    gang_count: "FULL GANG",
    equip_truck: "0",
    equip_lowbed: "0",
    equip_forklift: "0",
    equip_tug_master: "KAPAL+IKT",
    status_sandar: "ON SCHEDULE",
    status_tolak: "ON SCHEDULE",
    status_sandar_internal: "",
    remarks: "",
    port_origin: "",
    port_destination: "",
    plan_disc_cbu: 0,
    plan_load_cbu: 0,
    plan_disc_truck: 0,
    plan_load_truck: 0,
    plan_disc_hh: 0,
    plan_load_hh: 0,
    plan_disc_part: 0,
    plan_load_part: 0,
    plan_disc_unitized: 0,
    plan_load_unitized: 0,
    plan_disc_motor: 0,
    plan_load_motor: 0,
    plan_disc_maffi: 0,
    plan_load_maffi: 0,
    act_disc_cbu: 0,
    act_load_cbu: 0,
    act_disc_truck: 0,
    act_load_truck: 0,
    act_disc_hh: 0,
    act_load_hh: 0,
    act_disc_part: 0,
    act_load_part: 0,
    act_disc_unitized: 0,
    act_load_unitized: 0,
    act_disc_motor: 0,
    act_load_motor: 0,
    act_disc_maffi: 0,
    act_load_maffi: 0,
    activities: [],
    documents: [],
  };
}

export default function VesselEditor({ vesselId }: { vesselId?: number }) {
  const router = useRouter();
  const { year, month, canEditVessels } = useAppContext();

  const [form, setForm] = useState<VesselCallInput>(() => makeEmptyVessel(year, month));
  const [masterVessels, setMasterVessels] = useState<MasterVessel[]>([]);
  const [masterActivities, setMasterActivities] = useState<MasterActivity[]>([]);
  const [masterGroups, setMasterGroups] = useState<ShippingLineGroup[]>([]);
  const [masterStatuses, setMasterStatuses] = useState<MasterStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    const reqs: Promise<Response>[] = [
      apiFetch("/api/master/vessels?limit=800"),
      apiFetch("/api/master/references"),
    ];
    if (vesselId) {
      reqs.push(apiFetch(`/api/vessels/${vesselId}`));
    }

    Promise.all(reqs)
      .then((responses) => Promise.all(responses.map((r) => r.json())))
      .then(([mvData, refData, callData]) => {
        if (!active) return;
        setMasterVessels(mvData.vessels || []);
        setMasterActivities(refData.activities || []);
        setMasterGroups(refData.groups || []);
        setMasterStatuses(refData.statuses || []);
        if (callData?.vessel) {
          setForm(callData.vessel);
        } else if (!vesselId) {
          setForm(makeEmptyVessel(year, month));
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [vesselId, year, month]);

  const activityMap = useMemo(() => {
    const m = new Map<string, MasterActivity>();
    for (const a of masterActivities) m.set(a.name.trim().toUpperCase(), a);
    return m;
  }, [masterActivities]);

  const groupMap = useMemo(() => {
    const m = new Map<string, ShippingLineGroup>();
    for (const g of masterGroups) m.set(g.shipping_line.trim().toUpperCase(), g);
    return m;
  }, [masterGroups]);

  const sandarOptions = useMemo(
    () => masterStatuses.filter((s) => s.category === "SANDAR").map((s) => s.name),
    [masterStatuses]
  );
  const tolakOptions = useMemo(
    () => masterStatuses.filter((s) => s.category === "TOLAK").map((s) => s.name),
    [masterStatuses]
  );

  // Real-time KPI computation (100% synced with backend & Excel formulas!)
  const { kpi, enrichedLogs } = useMemo(
    () => computeVesselKPI(form, activityMap, groupMap),
    [form, activityMap, groupMap]
  );

  const setField = <K extends keyof VesselCallInput>(key: K, val: VesselCallInput[K]) => {
    setForm((prev) => {
      const next = { ...prev, [key]: val };
      if (key === "loa" || key === "start_kade") {
        next.end_kade = (Number(next.start_kade) || 0) + (Number(next.loa) || 0);
      }
      return next;
    });
  };

  // Auto-fill from Master Kapal (replaces VLOOKUP to MASTER KAPAL.xlsx)
  const handleVesselNameChange = (nameVal: string) => {
    const matched = masterVessels.find(
      (mv) => mv.name.toUpperCase() === nameVal.trim().toUpperCase()
    );
    if (matched) {
      setForm((prev) => ({
        ...prev,
        vessel_name: matched.name,
        shipping_line: matched.shipping_line,
        shipping_agent: matched.shipping_agent,
        loa: matched.loa,
        gt: matched.gt,
        berth_side: matched.berth_side || prev.berth_side,
        start_kade: matched.start_kade,
        end_kade: matched.start_kade + matched.loa,
      }));
    } else {
      setField("vessel_name", nameVal);
    }
  };

  const addActivityRow = () => {
    const logs = form.activities || [];
    const prev = logs[logs.length - 1];
    const start_date = prev ? prev.end_date || form.atb_date : form.atb_date;
    const start_time = prev ? prev.end_time || form.atb_time : form.atb_time;
    const nextRow = {
      seq: logs.length + 1,
      start_date: start_date || null,
      start_time: start_time || null,
      end_date: start_date || null,
      end_time: start_time || null,
      activity_name: masterActivities[0]?.name || "OPEN RAMPDOOR",
    };
    setField("activities", [...logs, nextRow]);
  };

  const updateActivityRow = (
    idx: number,
    patch: Partial<{
      start_date: string | null;
      start_time: string | null;
      end_date: string | null;
      end_time: string | null;
      activity_name: string;
    }>
  ) => {
    const logs = [...(form.activities || [])];
    logs[idx] = { ...logs[idx], ...patch };
    // Auto-chain next row's start time when end time is edited (like Excel Y35=AE34, AB35=AH34)
    if ((patch.end_date !== undefined || patch.end_time !== undefined) && logs[idx + 1]) {
      logs[idx + 1] = {
        ...logs[idx + 1],
        start_date: logs[idx].end_date,
        start_time: logs[idx].end_time,
      };
    }
    setField("activities", logs);
  };

  const removeActivityRow = (idx: number) => {
    const logs = (form.activities || []).filter((_, i) => i !== idx);
    setField("activities", logs);
  };

  const addDocRow = () => {
    setField("documents", [
      ...(form.documents || []),
      { maker: "", npe_time: "", vin_list_time: "", remarks: "" },
    ]);
  };

  const updateDocRow = (
    idx: number,
    patch: Partial<{ maker: string; npe_time: string; vin_list_time: string; remarks: string }>
  ) => {
    const docs = [...(form.documents || [])];
    docs[idx] = { ...docs[idx], ...patch };
    setField("documents", docs);
  };

  const removeDocRow = (idx: number) => {
    setField(
      "documents",
      (form.documents || []).filter((_, i) => i !== idx)
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditVessels) return;
    setSaving(true);
    setMessage(null);
    try {
      const url = vesselId ? `/api/vessels/${vesselId}` : "/api/vessels";
      const method = vesselId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "error", text: data.error || "Gagal menyimpan data kapal." });
        setSaving(false);
        return;
      }
      setMessage({ type: "success", text: "Sheet kapal berhasil disimpan & semua KPI diperbarui." });
      if (!vesselId && data.vessel?.id) {
        router.replace(`/vessels/${data.vessel.id}`);
      } else if (data.vessel) {
        setForm(data.vessel);
      }
    } catch {
      setMessage({ type: "error", text: "Terjadi kesalahan jaringan saat menyimpan." });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="card">
        <div className="card-body" style={{ textAlign: "center", padding: 48, color: "#64748b" }}>
          Memuat sheet kapal...
        </div>
      </div>
    );
  }

  const ro = !canEditVessels;

  return (
    <form onSubmit={handleSave}>
      <div className="page-header no-print">
        <div>
          <Link
            href="/vessels"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 12.5,
              fontWeight: 600,
              color: "var(--accent)",
              marginBottom: 6,
            }}
          >
            <ArrowLeft size={14} /> Kembali ke Daftar Kapal
          </Link>
          <h1>
            {vesselId
              ? `${form.vessel_name || "Sheet Kapal"} ${form.voyage ? `(${form.voyage})` : ""}`
              : "Tambah Sheet Kapal Baru"}
          </h1>
          <p>
            Periode laporan:{" "}
            <strong>
              {MONTH_NAMES_ID[(form.period_month || 1) - 1]} {form.period_year}
            </strong>{" "}
            • Grup Pelayaran: <strong>{kpi.flag_group}</strong>
          </p>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => window.print()}
          >
            <Printer size={15} />
            <span>Cetak Berita Acara</span>
          </button>
          {canEditVessels && (
            <button id="btn-save-vessel" type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={15} />
              <span>{saving ? "Menyimpan..." : "Simpan Sheet Kapal"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Print-only header */}
      <div className="print-only" style={{ marginBottom: 12, borderBottom: "2px solid #0f2942", paddingBottom: 8 }}>
        <div style={{ fontSize: 9, fontWeight: 800, color: "#1d4ed8", letterSpacing: "0.08em", textTransform: "uppercase" }}>
          PT INDONESIA KENDARAAN TERMINAL Tbk (IPCC) — TERMINAL KENDARAAN TANJUNG PRIOK
        </div>
        <div style={{ fontSize: 15, fontWeight: 800, color: "#0f2942", marginTop: 2 }}>
          BERITA ACARA RENCANA &amp; REALISASI PENYANDARAN KAPAL
        </div>
        <div style={{ fontSize: 10, color: "#334155", marginTop: 3 }}>
          <strong>{form.vessel_name || "-"}</strong> • Voyage <strong className="mono">{form.voyage || "-"}</strong> •{" "}
          {form.shipping_line || "-"} / {form.shipping_agent || "-"} • Periode{" "}
          <strong>
            {MONTH_NAMES_ID[(form.period_month || 1) - 1]} {form.period_year}
          </strong>
        </div>
      </div>

      {message && (
        <div className={`alert ${message.type === "error" ? "alert-error" : "alert-success"} no-print`}>
          {message.text}
        </div>
      )}

      {/* LIVE KPI RIBBON (Real-time Mirror of Excel Row 55 + BOR) */}
      <div className="live-kpi-ribbon">
        <div className="ribbon-cell">
          <span className="ribbon-lbl">Berthing Time (BT)</span>
          <span className="ribbon-val mono">{formatDurationHM(kpi.bt_minutes)}</span>
        </div>
        <div className="ribbon-cell">
          <span className="ribbon-lbl">NOT + IT</span>
          <span className="ribbon-val mono">{formatDurationHM(kpi.not_it_minutes)}</span>
        </div>
        <div className="ribbon-cell">
          <span className="ribbon-lbl">Effective Time (ET)</span>
          <span className="ribbon-val mono">{formatDurationHM(kpi.et_minutes)}</span>
        </div>
        <div className="ribbon-cell">
          <span className="ribbon-lbl">ET / BT</span>
          <span className="ribbon-val mono">{formatPercent(kpi.et_bt_ratio)}</span>
        </div>
        <div className="ribbon-cell">
          <span className="ribbon-lbl">USH (Target {kpi.ksop_target})</span>
          <span
            className="ribbon-val mono"
            style={{ color: kpi.ush >= kpi.ksop_target ? "#5eead4" : "#fde68a" }}
          >
            {kpi.ush.toFixed(2)}
          </span>
        </div>
        <div className="ribbon-cell">
          <span className="ribbon-lbl">BOR Bulan</span>
          <span className="ribbon-val mono">{formatPercent(kpi.bor, 2)}</span>
        </div>
      </div>

      {/* SECTION 1: IDENTITAS KAPAL (Auto-lookup Master Kapal) */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">1. Identitas Kapal & Dermaga (Auto-Lookup Master Kapal)</div>
            <div className="card-sub">
              Pilih dari {masterVessels.length} Master Kapal untuk mengisi otomatis Pelayaran, Agen, LOA, GT, dan Kade.
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <select
              className="select input-sm"
              style={{ width: 130 }}
              value={form.period_month}
              disabled={ro}
              onChange={(e) => setField("period_month", Number(e.target.value))}
            >
              {MONTH_NAMES_ID.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
            <input
              type="number"
              className="input input-sm mono"
              style={{ width: 84 }}
              value={form.period_year}
              disabled={ro}
              onChange={(e) => setField("period_year", Number(e.target.value))}
            />
          </div>
        </div>
        <div className="card-body">
          <div className="form-grid-4">
            <div className="field" style={{ gridColumn: "span 2" }}>
              <label htmlFor="vessel-name-input">Nama Kapal (Ketik / Pilih Master Kapal) *</label>
              <input
                id="vessel-name-input"
                list="master-vessel-datalist"
                className="input"
                value={form.vessel_name}
                disabled={ro}
                required
                placeholder="Contoh: MV. DIONYSOS LEADER"
                onChange={(e) => handleVesselNameChange(e.target.value)}
              />
              <datalist id="master-vessel-datalist">
                {masterVessels.map((mv) => (
                  <option key={mv.id} value={mv.name}>
                    {mv.shipping_line} — LOA {mv.loa}m / GT {mv.gt}
                  </option>
                ))}
              </datalist>
            </div>

            <div className="field">
              <label>Voyage</label>
              <input
                className="input mono"
                value={form.voyage}
                disabled={ro}
                placeholder="131-132"
                onChange={(e) => setField("voyage", e.target.value)}
              />
            </div>

            <div className="field">
              <label>Ex. Kapal (Kapal Sebelumnya)</label>
              <input
                className="input"
                value={form.ex_vessel}
                disabled={ro}
                placeholder="MV. ..."
                onChange={(e) => setField("ex_vessel", e.target.value)}
              />
            </div>

            <div className="field">
              <label>Shipping Line (Pelayaran)</label>
              <input
                className="input"
                value={form.shipping_line}
                disabled={ro}
                onChange={(e) => setField("shipping_line", e.target.value)}
              />
            </div>

            <div className="field">
              <label>Shipping Agent</label>
              <input
                className="input"
                value={form.shipping_agent}
                disabled={ro}
                onChange={(e) => setField("shipping_agent", e.target.value)}
              />
            </div>

            <div className="field">
              <label>LOA (Meter)</label>
              <input
                type="number"
                step="0.1"
                className="input mono"
                value={form.loa}
                disabled={ro}
                onChange={(e) => setField("loa", Number(e.target.value))}
              />
            </div>

            <div className="field">
              <label>GT (Gross Tonnage)</label>
              <input
                type="number"
                className="input mono"
                value={form.gt}
                disabled={ro}
                onChange={(e) => setField("gt", Number(e.target.value))}
              />
            </div>

            <div className="field">
              <label>Dermaga</label>
              <input
                className="input"
                value={form.berth_name}
                disabled={ro}
                placeholder="TPT II"
                onChange={(e) => setField("berth_name", e.target.value)}
              />
            </div>

            <div className="field">
              <label>Posisi Sandar</label>
              <select
                className="select"
                value={form.berth_side}
                disabled={ro}
                onChange={(e) => setField("berth_side", e.target.value)}
              >
                <option value="KANAN">KANAN</option>
                <option value="KIRI">KIRI</option>
                <option value="BEACHING">BEACHING</option>
                <option value="">-</option>
              </select>
            </div>

            <div className="field">
              <label>Start Kade (m)</label>
              <input
                type="number"
                className="input mono"
                value={form.start_kade}
                disabled={ro}
                onChange={(e) => setField("start_kade", Number(e.target.value))}
              />
            </div>

            <div className="field">
              <label>End Kade (= Start + LOA)</label>
              <input
                type="number"
                className="input mono"
                value={form.end_kade}
                disabled={ro}
                onChange={(e) => setField("end_kade", Number(e.target.value))}
              />
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: RENCANA vs REALISASI JADWAL */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div className="card-title">2A. Rapat Koordinasi Rencana Sandar</div>
            <div className="field" style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <label style={{ margin: 0 }}>Tgl Rapat:</label>
              <input
                type="date"
                className="input input-sm mono no-print"
                style={{ width: 140 }}
                value={form.meeting_date || ""}
                disabled={ro}
                onChange={(e) => setField("meeting_date", e.target.value || null)}
              />
              <span className="print-only-inline mono" style={{ fontWeight: 700 }}>{form.meeting_date || "-"}</span>
            </div>
          </div>
          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {(
              [
                ["Rencana Tiba (ETA)", "eta_date", "eta_time"],
                ["Rencana Sandar (ETB)", "etb_date", "etb_time"],
                ["Rencana Mulai Kerja (ETS)", "ets_date", "ets_time"],
                ["Rencana Selesai Kerja (ETC)", "etc_date", "etc_time"],
                ["Rencana Tolak (ETD)", "etd_date", "etd_time"],
                ["RPKOP", "rpkop_date", "rpkop_time"],
              ] as const
            ).map(([label, dKey, tKey]) => (
              <div
                key={dKey}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1.2fr 1fr 0.75fr",
                  gap: 8,
                  alignItems: "center",
                }}
              >
                <label style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-secondary)" }}>{label}</label>
                <div>
                  <input
                    type="date"
                    className="input input-sm mono no-print"
                    value={form[dKey] || ""}
                    disabled={ro}
                    onChange={(e) => setField(dKey, e.target.value || null)}
                  />
                  <span className="print-only-inline mono">{form[dKey] || "-"}</span>
                </div>
                <div>
                  <input
                    type="time"
                    className="input input-sm mono no-print"
                    value={form[tKey] || ""}
                    disabled={ro}
                    onChange={(e) => setField(tKey, e.target.value || null)}
                  />
                  <span className="print-only-inline mono">{form[tKey] || "-"}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">2B. Realisasi Penyandaran & Status</div>
            <div className="field" style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <label style={{ margin: 0 }}>Tgl Realisasi:</label>
              <input
                type="date"
                className="input input-sm mono no-print"
                style={{ width: 140 }}
                value={form.realization_date || ""}
                disabled={ro}
                onChange={(e) => setField("realization_date", e.target.value || null)}
              />
              <span className="print-only-inline mono" style={{ fontWeight: 700 }}>{form.realization_date || "-"}</span>
            </div>
          </div>
          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {(
              [
                ["Realisasi Tiba (ATA)", "ata_date", "ata_time"],
                ["Realisasi Sandar (ATB) *", "atb_date", "atb_time"],
                ["Realisasi Mulai Kerja (ATS)", "ats_date", "ats_time"],
                ["Realisasi Selesai Kerja (ATC)", "atc_date", "atc_time"],
                ["Realisasi Tolak (ATD) *", "atd_date", "atd_time"],
              ] as const
            ).map(([label, dKey, tKey]) => (
              <div
                key={dKey}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1.2fr 1fr 0.75fr",
                  gap: 8,
                  alignItems: "center",
                }}
              >
                <label style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-secondary)" }}>{label}</label>
                <div>
                  <input
                    type="date"
                    className="input input-sm mono no-print"
                    value={form[dKey] || ""}
                    disabled={ro}
                    onChange={(e) => setField(dKey, e.target.value || null)}
                  />
                  <span className="print-only-inline mono">{form[dKey] || "-"}</span>
                </div>
                <div>
                  <input
                    type="time"
                    className="input input-sm mono no-print"
                    value={form[tKey] || ""}
                    disabled={ro}
                    onChange={(e) => setField(tKey, e.target.value || null)}
                  />
                  <span className="print-only-inline mono">{form[tKey] || "-"}</span>
                </div>
              </div>
            ))}

            <div className="form-grid" style={{ marginTop: 4 }}>
              <div className="field">
                <label>Status Sandar</label>
                <select
                  className="select input-sm no-print"
                  value={form.status_sandar}
                  disabled={ro}
                  onChange={(e) => setField("status_sandar", e.target.value)}
                >
                  {sandarOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <span className="print-only-inline" style={{ fontWeight: 700 }}>{form.status_sandar || "-"}</span>
              </div>
              <div className="field">
                <label>Status Tolak</label>
                <select
                  className="select input-sm no-print"
                  value={form.status_tolak}
                  disabled={ro}
                  onChange={(e) => setField("status_tolak", e.target.value)}
                >
                  {tolakOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <span className="print-only-inline" style={{ fontWeight: 700 }}>{form.status_tolak || "-"}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 3: 7-CATEGORY CARGO MATRIX (RENCANA vs REALISASI) */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">
              3. Rencana & Realisasi Bongkar Muat (7 Kategori Muatan)
            </div>
            <div className="card-sub">
              Seluruh 7 kategori (termasuk UNITIZED CARGO & MOTOR) otomatis masuk ke rekap SUMMARY dan perhitungan USH.
            </div>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th className="navy" rowSpan={2}>
                  Jenis Barang
                </th>
                <th className="sub center" colSpan={3}>
                  RENCANA (PLAN)
                </th>
                <th className="navy center" colSpan={3}>
                  REALISASI (ACTUAL)
                </th>
              </tr>
              <tr>
                <th className="right">Bongkar</th>
                <th className="right">Muat</th>
                <th className="right">Total Plan</th>
                <th className="right">Bongkar</th>
                <th className="right">Muat</th>
                <th className="right">Total Realisasi</th>
              </tr>
            </thead>
            <tbody>
              {CARGO_CATEGORIES.map((cat) => {
                const pdKey = `plan_disc_${cat.key}` as keyof VesselCallInput;
                const plKey = `plan_load_${cat.key}` as keyof VesselCallInput;
                const adKey = `act_disc_${cat.key}` as keyof VesselCallInput;
                const alKey = `act_load_${cat.key}` as keyof VesselCallInput;
                const pd = Number(form[pdKey]) || 0;
                const pl = Number(form[plKey]) || 0;
                const ad = Number(form[adKey]) || 0;
                const al = Number(form[alKey]) || 0;
                return (
                  <tr key={cat.key}>
                    <td style={{ fontWeight: 600 }}>{cat.label}</td>
                    <td className="right">
                      <input
                        type="number"
                        min={0}
                        className="input input-sm mono no-print"
                        style={{ width: 96, textAlign: "right" }}
                        value={pd}
                        disabled={ro}
                        onChange={(e) => setField(pdKey, Number(e.target.value) as never)}
                      />
                      <span className="print-only-inline mono">{pd.toLocaleString("id-ID")}</span>
                    </td>
                    <td className="right">
                      <input
                        type="number"
                        min={0}
                        className="input input-sm mono no-print"
                        style={{ width: 96, textAlign: "right" }}
                        value={pl}
                        disabled={ro}
                        onChange={(e) => setField(plKey, Number(e.target.value) as never)}
                      />
                      <span className="print-only-inline mono">{pl.toLocaleString("id-ID")}</span>
                    </td>
                    <td className="right mono" style={{ fontWeight: 600 }}>
                      {(pd + pl).toLocaleString("id-ID")}
                    </td>
                    <td className="right">
                      <input
                        type="number"
                        min={0}
                        className="input input-sm mono no-print"
                        style={{ width: 96, textAlign: "right" }}
                        value={ad}
                        disabled={ro}
                        onChange={(e) => setField(adKey, Number(e.target.value) as never)}
                      />
                      <span className="print-only-inline mono">{ad.toLocaleString("id-ID")}</span>
                    </td>
                    <td className="right">
                      <input
                        type="number"
                        min={0}
                        className="input input-sm mono no-print"
                        style={{ width: 96, textAlign: "right" }}
                        value={al}
                        disabled={ro}
                        onChange={(e) => setField(alKey, Number(e.target.value) as never)}
                      />
                      <span className="print-only-inline mono">{al.toLocaleString("id-ID")}</span>
                    </td>
                    <td className="right mono" style={{ fontWeight: 700, color: "var(--text-primary)" }}>
                      {(ad + al).toLocaleString("id-ID")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td>TOTAL</td>
                <td className="right mono">{kpi.plan_disc_total.toLocaleString("id-ID")}</td>
                <td className="right mono">{kpi.plan_load_total.toLocaleString("id-ID")}</td>
                <td className="right mono">{kpi.plan_grand_total.toLocaleString("id-ID")}</td>
                <td className="right mono">{kpi.act_disc_total.toLocaleString("id-ID")}</td>
                <td className="right mono">{kpi.act_load_total.toLocaleString("id-ID")}</td>
                <td className="right mono">{kpi.act_grand_total.toLocaleString("id-ID")}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* SECTION 4: LOG KEGIATAN KAPAL (NOT / IT) */}
      <div className="card card-allow-break print-page-break">
        <div className="card-header">
          <div>
            <div className="card-title">4. Log Kegiatan Kapal (Perhitungan NOT + IT Otomatis)</div>
            <div className="card-sub">
              Waktu mulai baris baru otomatis menyambung dari waktu akhir baris sebelumnya. Aktivitas bertanda{" "}
              <strong>YES</strong> di Master Aktivitas masuk hitungan NOT+IT.
            </div>
          </div>
          {canEditVessels && (
            <button type="button" className="btn btn-outline btn-sm no-print" onClick={addActivityRow}>
              <Plus size={14} />
              <span>Tambah Baris Kegiatan</span>
            </button>
          )}
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th className="center">No</th>
                <th>Mulai Tgl</th>
                <th>Mulai Jam</th>
                <th>Akhir Tgl</th>
                <th>Akhir Jam</th>
                <th>Kegiatan (ACTIVITY+VESSEL)</th>
                <th className="center">Tipe</th>
                <th className="right">Durasi NOT+IT</th>
                {canEditVessels && <th className="center no-print">Hapus</th>}
              </tr>
            </thead>
            <tbody>
              {enrichedLogs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="center" style={{ padding: 24, color: "#64748b" }}>
                    Belum ada baris log kegiatan kapal.
                  </td>
                </tr>
              ) : (
                enrichedLogs.map((log, idx) => (
                  <tr key={idx}>
                    <td className="center mono">{idx + 1}</td>
                    <td>
                      <input
                        type="date"
                        className="input input-sm mono no-print"
                        value={log.start_date || ""}
                        disabled={ro}
                        onChange={(e) => updateActivityRow(idx, { start_date: e.target.value || null })}
                      />
                      <span className="print-only-inline mono">{log.start_date || "-"}</span>
                    </td>
                    <td>
                      <input
                        type="time"
                        className="input input-sm mono no-print"
                        value={log.start_time || ""}
                        disabled={ro}
                        onChange={(e) => updateActivityRow(idx, { start_time: e.target.value || null })}
                      />
                      <span className="print-only-inline mono">{log.start_time || "-"}</span>
                    </td>
                    <td>
                      <input
                        type="date"
                        className="input input-sm mono no-print"
                        value={log.end_date || ""}
                        disabled={ro}
                        onChange={(e) => updateActivityRow(idx, { end_date: e.target.value || null })}
                      />
                      <span className="print-only-inline mono">{log.end_date || "-"}</span>
                    </td>
                    <td>
                      <input
                        type="time"
                        className="input input-sm mono no-print"
                        value={log.end_time || ""}
                        disabled={ro}
                        onChange={(e) => updateActivityRow(idx, { end_time: e.target.value || null })}
                      />
                      <span className="print-only-inline mono">{log.end_time || "-"}</span>
                    </td>
                    <td>
                      <select
                        className="select input-sm no-print"
                        value={log.activity_name}
                        disabled={ro}
                        onChange={(e) => updateActivityRow(idx, { activity_name: e.target.value })}
                      >
                        {!masterActivities.some((a) => a.name === log.activity_name) && (
                          <option value={log.activity_name}>{log.activity_name}</option>
                        )}
                        {masterActivities.map((a) => (
                          <option key={a.id} value={a.name}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                      <span className="print-only-inline">{log.activity_name || "-"}</span>
                    </td>
                    <td className="center">
                      <span
                        className={`badge ${
                          log.counted
                            ? log.activity_type === "IT"
                              ? "badge-danger"
                              : "badge-warning"
                            : "badge-success"
                        }`}
                      >
                        {log.counted ? `${log.activity_type} (YES)` : "OPS (ET)"}
                      </span>
                    </td>
                    <td className="right mono" style={{ fontWeight: log.counted ? 700 : 400 }}>
                      {formatDurationHM(log.duration_minutes || 0)}
                    </td>
                    {canEditVessels && (
                      <td className="center no-print">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ color: "var(--danger)" }}
                          onClick={() => removeActivityRow(idx)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={7} className="right">
                  TOTAL NOT + IT
                </td>
                <td className="right mono">{formatDurationHM(kpi.not_it_minutes)}</td>
                {canEditVessels && <td className="no-print" />}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* SECTION 5: STEVEDORING, ALAT BANTU, PORT & DOKUMEN */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div className="card-title">5. Stevedoring, Alat Bantu & Pelabuhan</div>
          </div>
          <div className="card-body">
            <div className="form-grid">
              <div className="field">
                <label>Stevedoring (PBM)</label>
                <input
                  className="input"
                  value={form.stevedoring}
                  disabled={ro}
                  onChange={(e) => setField("stevedoring", e.target.value)}
                />
              </div>
              <div className="field">
                <label>Jumlah Gang</label>
                <input
                  className="input"
                  value={form.gang_count}
                  disabled={ro}
                  onChange={(e) => setField("gang_count", e.target.value)}
                />
              </div>
              <div className="field">
                <label>Truck</label>
                <input
                  className="input mono"
                  value={form.equip_truck}
                  disabled={ro}
                  onChange={(e) => setField("equip_truck", e.target.value)}
                />
              </div>
              <div className="field">
                <label>Lowbed</label>
                <input
                  className="input mono"
                  value={form.equip_lowbed}
                  disabled={ro}
                  onChange={(e) => setField("equip_lowbed", e.target.value)}
                />
              </div>
              <div className="field">
                <label>Forklift</label>
                <input
                  className="input mono"
                  value={form.equip_forklift}
                  disabled={ro}
                  onChange={(e) => setField("equip_forklift", e.target.value)}
                />
              </div>
              <div className="field">
                <label>Tug Master</label>
                <input
                  className="input"
                  value={form.equip_tug_master}
                  disabled={ro}
                  onChange={(e) => setField("equip_tug_master", e.target.value)}
                />
              </div>
              <div className="field">
                <label>Port Origin</label>
                <input
                  className="input"
                  value={form.port_origin}
                  disabled={ro}
                  onChange={(e) => setField("port_origin", e.target.value)}
                />
              </div>
              <div className="field">
                <label>Port Destination</label>
                <input
                  className="input"
                  value={form.port_destination}
                  disabled={ro}
                  onChange={(e) => setField("port_destination", e.target.value)}
                />
              </div>
              <div className="field" style={{ gridColumn: "span 2" }}>
                <label>Keterangan / Catatan</label>
                <input
                  className="input"
                  value={form.remarks}
                  disabled={ro}
                  onChange={(e) => setField("remarks", e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">6. Waktu Pengiriman Dokumen (NPE & VIN List)</div>
            {canEditVessels && (
              <button type="button" className="btn btn-outline btn-sm no-print" onClick={addDocRow}>
                <Plus size={14} />
                <span>Tambah Maker</span>
              </button>
            )}
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Maker</th>
                  <th>NPE</th>
                  <th>VIN List</th>
                  <th>Keterangan</th>
                  {canEditVessels && <th className="center no-print">Hapus</th>}
                </tr>
              </thead>
              <tbody>
                {(form.documents || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="center" style={{ padding: 24, color: "#64748b" }}>
                      Belum ada catatan dokumen NPE / VIN List.
                    </td>
                  </tr>
                ) : (
                  (form.documents || []).map((doc, idx) => (
                    <tr key={idx}>
                      <td>
                        <input
                          className="input input-sm no-print"
                          value={doc.maker}
                          disabled={ro}
                          placeholder="TMMIN / ADM..."
                          onChange={(e) => updateDocRow(idx, { maker: e.target.value })}
                        />
                        <span className="print-only-inline">{doc.maker || "-"}</span>
                      </td>
                      <td>
                        <input
                          className="input input-sm mono no-print"
                          value={doc.npe_time}
                          disabled={ro}
                          placeholder="HH:MM"
                          onChange={(e) => updateDocRow(idx, { npe_time: e.target.value })}
                        />
                        <span className="print-only-inline mono">{doc.npe_time || "-"}</span>
                      </td>
                      <td>
                        <input
                          className="input input-sm mono no-print"
                          value={doc.vin_list_time}
                          disabled={ro}
                          placeholder="HH:MM"
                          onChange={(e) => updateDocRow(idx, { vin_list_time: e.target.value })}
                        />
                        <span className="print-only-inline mono">{doc.vin_list_time || "-"}</span>
                      </td>
                      <td>
                        <input
                          className="input input-sm no-print"
                          value={doc.remarks}
                          disabled={ro}
                          onChange={(e) => updateDocRow(idx, { remarks: e.target.value })}
                        />
                        <span className="print-only-inline">{doc.remarks || "-"}</span>
                      </td>
                      {canEditVessels && (
                        <td className="center no-print">
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ color: "var(--danger)" }}
                            onClick={() => removeDocRow(idx)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* PRINT SIGNATURE BLOCK */}
      <div className="print-only">
        <div style={{ marginTop: 18, fontSize: 12 }}>
          TANJUNG PRIOK, {form.realization_date || form.atd_date || "...................."}
        </div>
        <div className="signature-grid">
          <div className="signature-box">
            <div style={{ fontWeight: 700 }}>STEVEDORING COMPANY</div>
            <div className="signature-space" />
            <div>( {form.stevedoring || "............................"} )</div>
          </div>
          <div className="signature-box">
            <div style={{ fontWeight: 700 }}>PELAYARAN / AGEN</div>
            <div className="signature-space" />
            <div>( {form.shipping_agent || "............................"} )</div>
          </div>
          <div className="signature-box">
            <div style={{ fontWeight: 700 }}>DBM. PERENCANAAN & PENGENDALIAN</div>
            <div className="signature-space" />
            <div>( .................................... )</div>
          </div>
        </div>
      </div>
    </form>
  );
}
