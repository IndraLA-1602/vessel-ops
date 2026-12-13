"use client";

import { apiFetch } from "@/lib/client-auth";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import AppShell, { useAppContext } from "@/components/AppShell";
import {
  MAJOR_LINE_GROUPS,
  MasterActivity,
  MasterStatus,
  MasterVessel,
  ShippingLineGroup,
} from "@/lib/types";

function MasterDataContent() {
  const { isAdmin } = useAppContext();
  const [tab, setTab] = useState<"vessels" | "activities" | "groups" | "statuses">("vessels");

  // Master vessels state
  const [vessels, setVessels] = useState<MasterVessel[]>([]);
  const [totalVessels, setTotalVessels] = useState(0);
  const [q, setQ] = useState("");
  const [newVessel, setNewVessel] = useState({
    name: "",
    shipping_line: "",
    shipping_agent: "",
    loa: 180,
    gt: 50000,
    berth_side: "KANAN",
    start_kade: 0,
  });

  // Reference tables state
  const [activities, setActivities] = useState<MasterActivity[]>([]);
  const [groups, setGroups] = useState<ShippingLineGroup[]>([]);
  const [statuses, setStatuses] = useState<MasterStatus[]>([]);

  const [newAct, setNewAct] = useState({ name: "", type: "IT", counted: true });
  const [newGroup, setNewGroup] = useState({
    shipping_line: "",
    flag_group: "OTHERS",
    ksop_target: 140,
  });
  const [newStatus, setNewStatus] = useState({ category: "SANDAR", name: "" });
  const [feedback, setFeedback] = useState("");

  const loadMasterVessels = useCallback(async (searchTerm: string) => {
    const res = await apiFetch(`/api/master/vessels?q=${encodeURIComponent(searchTerm)}&limit=150`);
    const data = await res.json();
    setVessels(data.vessels || []);
    setTotalVessels(data.total || 0);
  }, []);

  const loadRefs = useCallback(async () => {
    const res = await apiFetch("/api/master/references");
    const data = await res.json();
    setActivities(data.activities || []);
    setGroups(data.groups || []);
    setStatuses(data.statuses || []);
  }, []);

  useEffect(() => {
    loadMasterVessels(q);
  }, [q, loadMasterVessels]);

  useEffect(() => {
    loadRefs();
  }, [loadRefs]);

  const handleAddVessel = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback("");
    const res = await apiFetch("/api/master/vessels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newVessel),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error || "Gagal menambah kapal.");
      return;
    }
    setNewVessel({
      name: "",
      shipping_line: "",
      shipping_agent: "",
      loa: 180,
      gt: 50000,
      berth_side: "KANAN",
      start_kade: 0,
    });
    setFeedback("Master Kapal berhasil ditambahkan.");
    loadMasterVessels(q);
  };

  const handleDeleteVessel = async (id: number, name: string) => {
    if (!confirm(`Hapus "${name}" dari Master Kapal?`)) return;
    await apiFetch(`/api/master/vessels?id=${id}`, { method: "DELETE" });
    loadMasterVessels(q);
  };

  const handleAddRef = async (e: React.FormEvent, payload: Record<string, unknown>) => {
    e.preventDefault();
    setFeedback("");
    const res = await apiFetch("/api/master/references", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error || "Gagal menyimpan referensi.");
      return;
    }
    setActivities(data.activities || []);
    setGroups(data.groups || []);
    setStatuses(data.statuses || []);
    setNewAct({ name: "", type: "IT", counted: true });
    setNewGroup({ shipping_line: "", flag_group: "OTHERS", ksop_target: 140 });
    setNewStatus({ category: "SANDAR", name: "" });
    setFeedback("Data referensi berhasil disimpan.");
  };

  const handleDeleteRef = async (entity: string, id: number) => {
    if (!confirm("Hapus data referensi ini?")) return;
    const res = await apiFetch(`/api/master/references?entity=${entity}&id=${id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (res.ok) {
      setActivities(data.activities || []);
      setGroups(data.groups || []);
      setStatuses(data.statuses || []);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Master Data Kapal & Referensi Operasional</h1>
          <p>
            Menggantikan file eksternal <strong>MASTER KAPAL.xlsx</strong> ({totalVessels} kapal) dan
            sheet <strong>ACTIVITY+VESSEL</strong> secara terpusat.
            {!isAdmin && " (Mode baca saja — hanya Admin yang dapat mengubah Master Data)."}
          </p>
        </div>
      </div>

      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="tab-bar">
        <button
          className={`tab-btn ${tab === "vessels" ? "active" : ""}`}
          onClick={() => setTab("vessels")}
        >
          Master Kapal ({totalVessels})
        </button>
        <button
          className={`tab-btn ${tab === "activities" ? "active" : ""}`}
          onClick={() => setTab("activities")}
        >
          Aktivitas NOT / IT ({activities.length})
        </button>
        <button
          className={`tab-btn ${tab === "groups" ? "active" : ""}`}
          onClick={() => setTab("groups")}
        >
          Grup Pelayaran & Target KSOP ({groups.length})
        </button>
        <button
          className={`tab-btn ${tab === "statuses" ? "active" : ""}`}
          onClick={() => setTab("statuses")}
        >
          Status Sandar & Tolak ({statuses.length})
        </button>
      </div>

      {tab === "vessels" && (
        <>
          {isAdmin && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">Tambah Master Kapal Baru</div>
              </div>
              <form className="card-body" onSubmit={handleAddVessel}>
                <div className="form-grid-4">
                  <div className="field">
                    <label>Nama Kapal *</label>
                    <input
                      className="input"
                      required
                      placeholder="MV. ..."
                      value={newVessel.name}
                      onChange={(e) => setNewVessel({ ...newVessel, name: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Shipping Line</label>
                    <input
                      className="input"
                      placeholder="NYK LINE / K LINE..."
                      value={newVessel.shipping_line}
                      onChange={(e) => setNewVessel({ ...newVessel, shipping_line: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Shipping Agent</label>
                    <input
                      className="input"
                      placeholder="S A I / ..."
                      value={newVessel.shipping_agent}
                      onChange={(e) => setNewVessel({ ...newVessel, shipping_agent: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Posisi Sandar</label>
                    <select
                      className="select"
                      value={newVessel.berth_side}
                      onChange={(e) => setNewVessel({ ...newVessel, berth_side: e.target.value })}
                    >
                      <option value="KANAN">KANAN</option>
                      <option value="KIRI">KIRI</option>
                      <option value="BEACHING">BEACHING</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>LOA (m)</label>
                    <input
                      type="number"
                      className="input mono"
                      value={newVessel.loa}
                      onChange={(e) => setNewVessel({ ...newVessel, loa: Number(e.target.value) })}
                    />
                  </div>
                  <div className="field">
                    <label>GT</label>
                    <input
                      type="number"
                      className="input mono"
                      value={newVessel.gt}
                      onChange={(e) => setNewVessel({ ...newVessel, gt: Number(e.target.value) })}
                    />
                  </div>
                  <div className="field">
                    <label>Start Kade (m)</label>
                    <input
                      type="number"
                      className="input mono"
                      value={newVessel.start_kade}
                      onChange={(e) =>
                        setNewVessel({ ...newVessel, start_kade: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="field" style={{ justifyContent: "flex-end" }}>
                    <button type="submit" className="btn btn-primary">
                      <Plus size={15} /> Simpan Kapal
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          <div className="card">
            <div className="card-header">
              <div style={{ position: "relative", minWidth: 280, maxWidth: 420, flex: 1 }}>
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
                  placeholder="Cari nama kapal, shipping line, atau agen..."
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
              <div style={{ fontSize: 12, color: "#64748b" }}>
                Menampilkan {vessels.length} dari {totalVessels} kapal
              </div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nama Kapal</th>
                    <th>Shipping Line</th>
                    <th>Shipping Agent</th>
                    <th className="right">LOA (m)</th>
                    <th className="right">GT</th>
                    <th>Sandar</th>
                    <th className="right">Start Kade</th>
                    {isAdmin && <th className="center">Aksi</th>}
                  </tr>
                </thead>
                <tbody>
                  {vessels.map((v) => (
                    <tr key={v.id}>
                      <td style={{ fontWeight: 600 }}>{v.name}</td>
                      <td>{v.shipping_line}</td>
                      <td>{v.shipping_agent}</td>
                      <td className="right mono">{v.loa}</td>
                      <td className="right mono">{v.gt.toLocaleString("id-ID")}</td>
                      <td>{v.berth_side}</td>
                      <td className="right mono">{v.start_kade}</td>
                      {isAdmin && (
                        <td className="center">
                          <button
                            className="btn btn-outline btn-sm"
                            style={{ color: "var(--danger)" }}
                            onClick={() => handleDeleteVessel(v.id, v.name)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === "activities" && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">Master Aktivitas Kapal (ACTIVITY+VESSEL)</div>
          </div>
          {isAdmin && (
            <form
              className="card-body"
              style={{ borderBottom: "1px solid var(--border)" }}
              onSubmit={(e) => handleAddRef(e, { entity: "activity", ...newAct })}
            >
              <div className="form-grid-4">
                <div className="field">
                  <label>Nama Aktivitas</label>
                  <input
                    className="input"
                    required
                    value={newAct.name}
                    onChange={(e) => setNewAct({ ...newAct, name: e.target.value })}
                    placeholder="BAD WEATHER / BREAK..."
                  />
                </div>
                <div className="field">
                  <label>Tipe</label>
                  <select
                    className="select"
                    value={newAct.type}
                    onChange={(e) => setNewAct({ ...newAct, type: e.target.value })}
                  >
                    <option value="IT">IT (Idle Time)</option>
                    <option value="NOT">NOT (Non-Operating Time)</option>
                    <option value="OPERATION">OPERATION (Effective Time)</option>
                  </select>
                </div>
                <div className="field">
                  <label>Masuk Hitungan NOT+IT?</label>
                  <select
                    className="select"
                    value={newAct.counted ? "YES" : "NO"}
                    onChange={(e) => setNewAct({ ...newAct, counted: e.target.value === "YES" })}
                  >
                    <option value="YES">YES (Mengurangi ET)</option>
                    <option value="NO">NO (Waktu Operasi)</option>
                  </select>
                </div>
                <div className="field" style={{ justifyContent: "flex-end" }}>
                  <button type="submit" className="btn btn-primary">
                    <Plus size={15} /> Tambah
                  </button>
                </div>
              </div>
            </form>
          )}
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Aktivitas</th>
                  <th>Tipe</th>
                  <th>Dihitung NOT+IT</th>
                  {isAdmin && <th className="center">Hapus</th>}
                </tr>
              </thead>
              <tbody>
                {activities.map((a) => (
                  <tr key={a.id}>
                    <td style={{ fontWeight: 600 }}>{a.name}</td>
                    <td>{a.type}</td>
                    <td>
                      <span className={`badge ${a.counted ? "badge-warning" : "badge-success"}`}>
                        {a.counted ? "YES" : "NO"}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="center">
                        <button
                          className="btn btn-outline btn-sm"
                          style={{ color: "var(--danger)" }}
                          onClick={() => handleDeleteRef("activity", a.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "groups" && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">Pemetaan Shipping Line → Grup Pelayaran & Target KSOP</div>
          </div>
          {isAdmin && (
            <form
              className="card-body"
              style={{ borderBottom: "1px solid var(--border)" }}
              onSubmit={(e) => handleAddRef(e, { entity: "group", ...newGroup })}
            >
              <div className="form-grid-4">
                <div className="field">
                  <label>Nama Shipping Line</label>
                  <input
                    className="input"
                    required
                    value={newGroup.shipping_line}
                    onChange={(e) => setNewGroup({ ...newGroup, shipping_line: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Grup Flag</label>
                  <select
                    className="select"
                    value={newGroup.flag_group}
                    onChange={(e) => setNewGroup({ ...newGroup, flag_group: e.target.value })}
                  >
                    {MAJOR_LINE_GROUPS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Target USH (KSOP)</label>
                  <input
                    type="number"
                    className="input mono"
                    value={newGroup.ksop_target}
                    onChange={(e) =>
                      setNewGroup({ ...newGroup, ksop_target: Number(e.target.value) })
                    }
                  />
                </div>
                <div className="field" style={{ justifyContent: "flex-end" }}>
                  <button type="submit" className="btn btn-primary">
                    <Plus size={15} /> Tambah
                  </button>
                </div>
              </div>
            </form>
          )}
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Shipping Line</th>
                  <th>Grup Laporan (FLAG)</th>
                  <th className="right">Target KSOP (USH)</th>
                  {isAdmin && <th className="center">Hapus</th>}
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.id}>
                    <td style={{ fontWeight: 600 }}>{g.shipping_line}</td>
                    <td>
                      <span className="badge badge-info">{g.flag_group}</span>
                    </td>
                    <td className="right mono">{g.ksop_target}</td>
                    {isAdmin && (
                      <td className="center">
                        <button
                          className="btn btn-outline btn-sm"
                          style={{ color: "var(--danger)" }}
                          onClick={() => handleDeleteRef("group", g.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "statuses" && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">Daftar Status Sandar & Tolak</div>
          </div>
          {isAdmin && (
            <form
              className="card-body"
              style={{ borderBottom: "1px solid var(--border)" }}
              onSubmit={(e) => handleAddRef(e, { entity: "status", ...newStatus })}
            >
              <div className="form-grid-3">
                <div className="field">
                  <label>Kategori</label>
                  <select
                    className="select"
                    value={newStatus.category}
                    onChange={(e) => setNewStatus({ ...newStatus, category: e.target.value })}
                  >
                    <option value="SANDAR">SANDAR</option>
                    <option value="TOLAK">TOLAK</option>
                  </select>
                </div>
                <div className="field">
                  <label>Nama Status</label>
                  <input
                    className="input"
                    required
                    value={newStatus.name}
                    onChange={(e) => setNewStatus({ ...newStatus, name: e.target.value })}
                  />
                </div>
                <div className="field" style={{ justifyContent: "flex-end" }}>
                  <button type="submit" className="btn btn-primary">
                    <Plus size={15} /> Tambah
                  </button>
                </div>
              </div>
            </form>
          )}
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Kategori</th>
                  <th>Status</th>
                  {isAdmin && <th className="center">Hapus</th>}
                </tr>
              </thead>
              <tbody>
                {statuses.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <span
                        className={`badge ${s.category === "SANDAR" ? "badge-info" : "badge-neutral"}`}
                      >
                        {s.category}
                      </span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{s.name}</td>
                    {isAdmin && (
                      <td className="center">
                        <button
                          className="btn btn-outline btn-sm"
                          style={{ color: "var(--danger)" }}
                          onClick={() => handleDeleteRef("status", s.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MasterDataPage() {
  return (
    <AppShell title="Master Kapal & Referensi">
      <MasterDataContent />
    </AppShell>
  );
}
