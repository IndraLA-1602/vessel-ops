"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Database,
  FileSpreadsheet,
  FileText,
  Layers,
  LogOut,
  Menu,
  Palette,
  Presentation,
  ShieldAlert,
  Ship,
  Table2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { apiFetch, setStoredToken } from "@/lib/client-auth";
import { MONTH_NAMES_ID, UserSession } from "@/lib/types";
import LoginView from "./LoginView";

interface AppContextValue {
  user: UserSession;
  year: number;
  month: number;
  setYear: (y: number) => void;
  setMonth: (m: number) => void;
  canEditVessels: boolean;
  isAdmin: boolean;
  dataVersion: number;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext must be used inside AppShell");
  return ctx;
}

const THEMES = [
  { id: "obsidian", name: "Obsidian Neon", sw: ["#8B5CF6", "#EC4899", "#22D3EE"] },
  { id: "sapphire", name: "Sapphire Gold", sw: ["#0EA5E9", "#F59E0B", "#10B981"] },
  { id: "emerald", name: "Emerald Matrix", sw: ["#10B981", "#06B6D4", "#A3E635"] },
  { id: "pearl", name: "Executive Pearl", sw: ["#4F46E5", "#EC4899", "#0EA5E9"] },
];

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: BarChart3 },
  { href: "/vessels", label: "Sheet Kapal (Dinamis)", icon: Ship },
  { href: "/nearmiss", label: "Near-Miss & HSSE", icon: ShieldAlert },
  { href: "/summary", label: "Rekap Summary", icon: Table2 },
  { href: "/pelayaran", label: "Per Pelayaran", icon: Layers },
  { href: "/ppt", label: "Studio PPT", icon: Presentation },
  { href: "/notulensi", label: "Notulensi Rapat", icon: FileText },
  { href: "/master", label: "Master Data", icon: Database },
];

interface PreviewVessel {
  vessel_name: string;
  voyage: string;
  shipping_line: string;
  disc_total: number;
  load_total: number;
  logs_count: number;
}

export default function AppShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const [user, setUser] = useState<UserSession | null>(null);
  const [checking, setChecking] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [year, setYearState] = useState<number>(2026);
  const [month, setMonthState] = useState<number>(11);
  const [theme, setThemeState] = useState<string>("obsidian");
  const [themeOpen, setThemeOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [dataVersion, setDataVersion] = useState(0);

  // Excel Importer modal state
  const [impOpen, setImpOpen] = useState(false);
  const [impFile, setImpFile] = useState<File | null>(null);
  const [impBusy, setImpBusy] = useState(false);
  const [impErr, setImpErr] = useState("");
  const [impMode, setImpMode] = useState<"replace" | "merge">("replace");
  const [impPreview, setImpPreview] = useState<{
    formatLabel: string;
    year: number;
    month: number;
    count: number;
    vessels: PreviewVessel[];
  } | null>(null);

  useEffect(() => {
    try {
      const savedY = Number(localStorage.getItem("vessel_ops_year"));
      const savedM = Number(localStorage.getItem("vessel_ops_month"));
      const savedT = localStorage.getItem("vessel_ops_theme") || "obsidian";
      if (savedY >= 2020 && savedY <= 2035) setYearState(savedY);
      if (savedM >= 1 && savedM <= 12) setMonthState(savedM);
      setThemeState(savedT);
      document.documentElement.setAttribute("data-theme", savedT);
    } catch {
      document.documentElement.setAttribute("data-theme", "obsidian");
    }
  }, []);

  const applyTheme = (id: string) => {
    setThemeState(id);
    document.documentElement.setAttribute("data-theme", id);
    try {
      localStorage.setItem("vessel_ops_theme", id);
    } catch {
      // ignore
    }
  };

  const setYear = (y: number) => {
    setYearState(y);
    try { localStorage.setItem("vessel_ops_year", String(y)); } catch { /* ignore */ }
  };

  const setMonth = (m: number) => {
    setMonthState(m);
    try { localStorage.setItem("vessel_ops_month", String(m)); } catch { /* ignore */ }
  };

  useEffect(() => {
    let active = true;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);

    apiFetch("/api/auth/me", { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        setUser(data?.user || null);
        setChecking(false);
      })
      .catch(() => {
        if (active) {
          setUser(null);
          setChecking(false);
        }
      })
      .finally(() => clearTimeout(timer));

    return () => {
      active = false;
      clearTimeout(timer);
      ctrl.abort();
    };
  }, []);

  const handleLogout = async () => {
    setStoredToken(null);
    try { await apiFetch("/api/auth/logout", { method: "POST" }); } catch { /* ignore */ }
    setUser(null);
  };

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const res = await apiFetch(`/api/export/excel?year=${year}&month=${month}`);
      if (!res.ok) throw new Error("Export gagal");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const monthName = (MONTH_NAMES_ID[month - 1] || String(month)).toUpperCase();
      a.href = url;
      a.download = `VESSEL_SUMMARY_-_${monthName}_${year}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Gagal mengunduh Excel");
    } finally {
      setExporting(false);
    }
  };

  const handleExcelSelect = async (file: File | undefined) => {
    if (!file) return;
    setImpFile(file);
    setImpBusy(true);
    setImpErr("");
    setImpPreview(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("mode", "preview");
      const res = await apiFetch("/api/import/excel", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal membaca file Excel");
      setImpPreview(data);
    } catch (e) {
      setImpErr(e instanceof Error ? e.message : "Gagal memproses Excel");
    } finally {
      setImpBusy(false);
    }
  };

  const handleExcelConfirm = async () => {
    if (!impFile || !impPreview) return;
    setImpBusy(true);
    setImpErr("");
    try {
      const fd = new FormData();
      fd.append("file", impFile);
      fd.append("mode", impMode);
      fd.append("year", String(impPreview.year));
      fd.append("month", String(impPreview.month));
      const res = await apiFetch("/api/import/excel", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan impor");
      setYear(data.year);
      setMonth(data.month);
      setDataVersion((v) => v + 1);
      setImpOpen(false);
      setImpFile(null);
      setImpPreview(null);
      window.location.reload();
    } catch (e) {
      setImpErr(e instanceof Error ? e.message : "Gagal menyimpan data impor");
    } finally {
      setImpBusy(false);
    }
  };

  if (checking) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontWeight: 600 }}>
        Memeriksa sesi RENDAL Vessel Ops...
      </div>
    );
  }

  if (!user) {
    return <LoginView onSuccess={(loggedInUser) => setUser(loggedInUser)} />;
  }

  const canEditVessels = user.role === "admin" || user.role === "operator";
  const isAdmin = user.role === "admin";

  return (
    <AppContext.Provider value={{ user, year, month, setYear, setMonth, canEditVessels, isAdmin, dataVersion }}>
      <div className="app-layout">
        <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
          <div
            className="sidebar-brand"
            style={{
              flexDirection: "column",
              alignItems: "stretch",
              gap: 8,
              padding: "16px 14px 14px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div
                style={{
                  flex: 1,
                  background: "#FFFFFF",
                  borderRadius: 12,
                  padding: "8px 12px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 6px 16px rgba(0, 0, 0, 0.28)",
                }}
              >
                <img
                  src="/images/pelindo-ipcc-logo.png"
                  alt="Pelindo Multi Terminal — IPCC Terminal Kendaraan"
                  style={{ height: 34, width: "auto", maxWidth: "100%", objectFit: "contain", display: "block" }}
                />
              </div>
              {sidebarOpen && (
                <button className="btn-ghost" onClick={() => setSidebarOpen(false)} aria-label="Tutup menu">
                  <X size={18} />
                </button>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 4px" }}>
              <div className="brand-title" style={{ fontSize: 13 }}>
                RENDAL <span style={{ color: "#38BDF8" }}>Vessel Ops</span>
              </div>
              <div className="brand-sub" style={{ fontSize: 10.5 }}>
                TPT II
              </div>
            </div>
          </div>

          <nav className="sidebar-nav" aria-label="Menu Utama">
            <div className="nav-section-label">Operasional &amp; Studio</div>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link key={item.href} href={item.href} className={`nav-item ${isActive ? "active" : ""}`} onClick={() => setSidebarOpen(false)}>
                  <Icon size={17} />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {canEditVessels && (
              <>
                <div className="nav-section-label">Aksi Cepat</div>
                <button type="button" className="nav-item" style={{ background: "transparent", border: "none", width: "100%", cursor: "pointer" }} onClick={() => { setImpOpen(true); setSidebarOpen(false); }}>
                  <Upload size={17} />
                  <span>Import Excel (.xlsx)</span>
                </button>
              </>
            )}

            {isAdmin && (
              <>
                <div className="nav-section-label">Administrasi</div>
                <Link href="/users" className={`nav-item ${pathname.startsWith("/users") ? "active" : ""}`} onClick={() => setSidebarOpen(false)}>
                  <Users size={17} />
                  <span>Manajemen Pengguna</span>
                </Link>
              </>
            )}
          </nav>

          <div className="sidebar-footer">
            <div className="user-pill">
              <div className="user-meta">
                <div className="user-name">{user.full_name}</div>
                <span className={`role-tag ${user.role}`}>{user.role}</span>
              </div>
              <button id="btn-logout" className="btn-ghost" onClick={handleLogout} title="Keluar" aria-label="Keluar">
                <LogOut size={17} />
              </button>
            </div>
          </div>
        </aside>

        <div className="main-area">
          <header className="topbar">
            <div className="topbar-left">
              <button className="mobile-menu-btn" onClick={() => setSidebarOpen(true)} aria-label="Buka menu">
                <Menu size={18} />
              </button>
              <div className="topbar-title">{title}</div>
            </div>

            <div className="topbar-right">
              <div className="period-picker" title="Periode Laporan">
                <select id="global-month-select" value={month} onChange={(e) => setMonth(Number(e.target.value))} aria-label="Pilih Bulan">
                  {MONTH_NAMES_ID.map((mName, idx) => (
                    <option key={mName} value={idx + 1}>{mName}</option>
                  ))}
                </select>
                <select id="global-year-select" value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="Pilih Tahun">
                  {[2024, 2025, 2026, 2027, 2028].map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>

              <button type="button" className="btn btn-outline btn-sm" onClick={() => setThemeOpen(true)}>
                <Palette size={15} />
                <span>Tema</span>
              </button>

              {canEditVessels && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setImpOpen(true)}>
                  <Upload size={15} />
                  <span>Import .xlsx</span>
                </button>
              )}

              <button id="btn-export-excel" className="btn btn-accent btn-sm" onClick={handleExportExcel} disabled={exporting}>
                <FileSpreadsheet size={15} />
                <span>{exporting ? "Menyiapkan..." : "Export .xlsx"}</span>
              </button>
            </div>
          </header>

          <main className="page-content">{children}</main>
        </div>
      </div>

      {/* THEME CUSTOMIZER MODAL */}
      {themeOpen && (
        <div className="nx-modal-bg" onClick={() => setThemeOpen(false)}>
          <div className="nx-modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <strong style={{ fontSize: 15 }}>Pilih Tema Tampilan Kustom</strong>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setThemeOpen(false)}><X size={14} /></button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => applyTheme(t.id)}
                  className="btn btn-outline"
                  style={{
                    flexDirection: "column",
                    alignItems: "flex-start",
                    padding: 12,
                    borderColor: theme === t.id ? "var(--accent)" : undefined,
                  }}
                >
                  <div style={{ display: "flex", gap: 5, marginBottom: 6 }}>
                    {t.sw.map((c) => (
                      <span key={c} style={{ width: 14, height: 14, borderRadius: 99, background: c }} />
                    ))}
                  </div>
                  <span>{t.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* EXCEL (.XLSX) IMPORTER MODAL */}
      {impOpen && (
        <div className="nx-modal-bg" onClick={() => setImpOpen(false)}>
          <div className="nx-modal-card" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <strong style={{ fontSize: 15 }}>Import Data Kapal dari Excel (.xlsx)</strong>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setImpOpen(false)}><X size={14} /></button>
            </div>
            <label
              style={{
                display: "block",
                padding: 24,
                borderRadius: 12,
                border: "2px dashed var(--accent)",
                textAlign: "center",
                cursor: "pointer",
                marginBottom: 12,
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: 4 }}>
                {impBusy ? "Membaca file Excel..." : impFile ? impFile.name : "Klik untuk memilih file VESSEL_SUMMARY_-_*.xlsx"}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                Otomatis membaca seluruh sheet kapal aktif, jadwal ETA–ATD, 7 kategori muatan, dan log NOT/IT.
              </div>
              <input type="file" accept=".xlsx" hidden onChange={(e) => handleExcelSelect(e.target.files?.[0])} />
            </label>

            {impErr && <div className="alert alert-error">{impErr}</div>}

            {impPreview && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>
                  {impPreview.formatLabel} — {impPreview.count} Kapal ({MONTH_NAMES_ID[impPreview.month - 1]} {impPreview.year})
                </div>
                <div style={{ display: "flex", gap: 16, fontSize: 12.5 }}>
                  <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <input type="radio" checked={impMode === "replace"} onChange={() => setImpMode("replace")} /> Timpa bulan tersebut
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <input type="radio" checked={impMode === "merge"} onChange={() => setImpMode("merge")} /> Tambahkan (Merge)
                  </label>
                </div>
                <div style={{ maxHeight: 200, overflowY: "auto", border: "1px solid var(--border)", borderRadius: 8 }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Kapal / Voyage</th>
                        <th>Pelayaran</th>
                        <th className="right">Bongkar</th>
                        <th className="right">Muat</th>
                        <th className="right">Log</th>
                      </tr>
                    </thead>
                    <tbody>
                      {impPreview.vessels.map((v, idx) => (
                        <tr key={idx}>
                          <td style={{ fontWeight: 600 }}>{v.vessel_name} ({v.voyage})</td>
                          <td>{v.shipping_line}</td>
                          <td className="right mono">{v.disc_total.toLocaleString("id-ID")}</td>
                          <td className="right mono">{v.load_total.toLocaleString("id-ID")}</td>
                          <td className="right mono">{v.logs_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setImpOpen(false)}>Batal</button>
                  <button type="button" className="btn btn-accent btn-sm" disabled={impBusy} onClick={handleExcelConfirm}>
                    {impBusy ? "Menyimpan..." : `Impor ${impPreview.count} Kapal`}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </AppContext.Provider>
  );
}
