"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FolderOpen,
  Palette,
  Plus,
  Presentation,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import AppShell, { useAppContext } from "@/components/AppShell";
import {
  Slide2VesselActivityChart,
  Slide3EtaAllChart,
  Slide4EtaLineChart,
  Slide5PunctualityChart,
  Slide6ShipWheelChart,
  Slide7UshEtBtCharts,
  Slide8YorCharts,
} from "@/components/PptSlideCharts";
import { apiFetch } from "@/lib/client-auth";
import type { MonthlyReportPayload } from "@/lib/reports";
import {
  MAJOR_LINE_GROUPS,
  MONTH_NAMES_ID,
  NearMissRecord,
  PptDraftPayload,
  PptDraftRecord,
  PptInfoSlide,
} from "@/lib/types";

const DEFAULT_YOR_REAL = "46,43,36,27,25,31,38,57,66,66,69,68,66,49,34,51,64,63,63,72,82,70,71,73,80,88,75,69,75,67";
const DEFAULT_YOR_PRED = "57,60,72,84,82,81,84,71,69,74,73,57,55,58,68,69,81,92,102,103,99,98,63,64,30,31,32,33,31,24,19";

function fmtDateID(dateStr: string | null | undefined, timeStr: string | null | undefined): string {
  if (!dateStr) return "-";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  const d = m ? `${m[3]}-${m[2]}-${m[1]}` : dateStr;
  return timeStr ? `${d} / ${timeStr}` : d;
}

function parseYorNums(s: string): number[] {
  return s
    .split(/[,\s;]+/)
    .map((x) => Number(x.trim()))
    .filter((x) => Number.isFinite(x));
}

interface PptThemePreset {
  id: string;
  name: string;
  sw: [string, string, string];
  bgCss: string;
  isDark: boolean;
  titleHex: string;
  titleShadow: string;
  coverH1Hex: string;
  subTextHex: string;
  pillHex: string;
  pillTextHex: string;
  darkRowHex: string;
  hiHex: string;
  hiTextHex: string;
}

const PPT_THEMES: Record<string, PptThemePreset> = {
  ocean: {
    id: "ocean",
    name: "IKT Ocean Classic",
    sw: ["#4CC3E8", "#0022EE", "#16E028"],
    bgCss: "linear-gradient(135deg,#3AAEE0 0%,#7FE5F7 100%)",
    isDark: false,
    titleHex: "#0022EE",
    titleShadow: "0 1px 0 #fff",
    coverH1Hex: "#0F172A",
    subTextHex: "#0A2666",
    pillHex: "#0022EE",
    pillTextHex: "#FFFFFF",
    darkRowHex: "#0F2942",
    hiHex: "#16E028",
    hiTextHex: "#0F172A",
  },
  navy_gold: {
    id: "navy_gold",
    name: "Executive Navy Gold",
    sw: ["#0B1B3A", "#D97706", "#38BDF8"],
    bgCss: "linear-gradient(135deg,#09152E 0%,#162C5B 55%,#1E3A6E 100%)",
    isDark: true,
    titleHex: "#FBBF24",
    titleShadow: "none",
    coverH1Hex: "#FFFFFF",
    subTextHex: "#CBD5E1",
    pillHex: "#D97706",
    pillTextHex: "#FFFFFF",
    darkRowHex: "#0F172A",
    hiHex: "#10B981",
    hiTextHex: "#FFFFFF",
  },
  minimal_white: {
    id: "minimal_white",
    name: "Corporate Pearl White",
    sw: ["#F8FAFC", "#0369A1", "#0D9488"],
    bgCss: "linear-gradient(135deg,#FFFFFF 0%,#EEF4FA 100%)",
    isDark: false,
    titleHex: "#0369A1",
    titleShadow: "none",
    coverH1Hex: "#0F172A",
    subTextHex: "#475569",
    pillHex: "#0369A1",
    pillTextHex: "#FFFFFF",
    darkRowHex: "#0F172A",
    hiHex: "#14B8A6",
    hiTextHex: "#FFFFFF",
  },
  midnight_violet: {
    id: "midnight_violet",
    name: "Modern Midnight Violet",
    sw: ["#111827", "#7C3AED", "#EC4899"],
    bgCss: "linear-gradient(135deg,#0B1020 0%,#1E1B4B 60%,#312E81 100%)",
    isDark: true,
    titleHex: "#38BDF8",
    titleShadow: "none",
    coverH1Hex: "#F8FAFC",
    subTextHex: "#C4B5FD",
    pillHex: "#7C3AED",
    pillTextHex: "#FFFFFF",
    darkRowHex: "#1E1B4B",
    hiHex: "#EC4899",
    hiTextHex: "#FFFFFF",
  },
  emerald_port: {
    id: "emerald_port",
    name: "Green Port Emerald",
    sw: ["#064E3B", "#059669", "#A3E635"],
    bgCss: "linear-gradient(135deg,#064E3B 0%,#0F766E 65%,#115E59 100%)",
    isDark: true,
    titleHex: "#FDE68A",
    titleShadow: "none",
    coverH1Hex: "#FFFFFF",
    subTextHex: "#A7F3D0",
    pillHex: "#059669",
    pillTextHex: "#FFFFFF",
    darkRowHex: "#064E3B",
    hiHex: "#84CC16",
    hiTextHex: "#0F172A",
  },
  crimson_corp: {
    id: "crimson_corp",
    name: "Danantara Crimson",
    sw: ["#F1F5F9", "#B91C1C", "#D97706"],
    bgCss: "linear-gradient(135deg,#F8FAFC 0%,#E2E8F0 100%)",
    isDark: false,
    titleHex: "#B91C1C",
    titleShadow: "none",
    coverH1Hex: "#0F172A",
    subTextHex: "#334155",
    pillHex: "#B91C1C",
    pillTextHex: "#FFFFFF",
    darkRowHex: "#1E293B",
    hiHex: "#F59E0B",
    hiTextHex: "#0F172A",
  },
};

const FIXED_SLIDE_META: [string, string, string][] = [
  ["1. Cover", "Slide 1 — Cover & Dual Logo Header", "Atur pelayaran fokus, upload Logo Danantara & Logo Pelindo terpisah, dan foto kapal."],
  ["2. Vessel Activity", "Slide 2 — Vessel Activity & BOR", "Atur pelayaran yang disorot dan standar target BOR KSOP."],
  ["3. Trend ETA", "Slide 3 — Trend of E.T.A (Semua)", "Sesuaikan teks catatan distribusi ETA harian & mingguan semua kapal."],
  ["4. ETA Line", "Slide 4 — E.T.A Pelayaran Terpilih", "Sesuaikan catatan kunjungan ETA khusus pelayaran yang dipilih."],
  ["5. Punctuality", "Slide 5 — Punctuality (ETA vs ATA)", "Tambahkan keterangan penyebab keterlambatan/delay kapal jika diperlukan."],
  ["6. Traffic & Share", "Slide 6 — Traffic & Market Share", "Masukkan pembanding produksi tahun lalu (YoY) & bulan lalu (MoM), atau ubah catatan."],
  ["7. USH & ET/BT", "Slide 7 — USH & ET/BT", "Atur target KSOP USH & ET/BT serta catatan kapal bermuatan MAFFI."],
  ["8. YOR", "Slide 8 — YOR Realization & Prediction", "Input angka YOR harian (%), angka Planning/Realisasi, dan target KSOP YOR."],
];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function PptGeneratorContent() {
  const { year, month } = useAppContext();
  const [report, setReport] = useState<MonthlyReportPayload | null>(null);
  const [nearMisses, setNearMisses] = useState<NearMissRecord[]>([]);
  const [pullNmId, setPullNmId] = useState<number>(0);
  const [activeSlide, setActiveSlide] = useState(1);
  const [themeId, setThemeId] = useState("ocean");

  const [lineGroup, setLineGroup] = useState("NYK LINE");
  const [companyDisplayName, setCompanyDisplayName] = useState("NYK LINE INDONESIA");
  const [borKsopTarget, setBorKsopTarget] = useState(70);
  const [ushKsopTarget, setUshKsopTarget] = useState(140);
  const [etBtKsopTarget, setEtBtKsopTarget] = useState(70);
  const [yorKsopTarget, setYorKsopTarget] = useState(65);

  const [prevYearTotal, setPrevYearTotal] = useState("24268");
  const [prevMonthTotal, setPrevMonthTotal] = useState("21346");
  const [yorRealStr, setYorRealStr] = useState(DEFAULT_YOR_REAL);
  const [yorPredStr, setYorPredStr] = useState(DEFAULT_YOR_PRED);
  const [yorRealPlan, setYorRealPlan] = useState(38328);
  const [yorRealActual, setYorRealActual] = useState(35144);
  const [yorPredPlan, setYorPredPlan] = useState(34641);
  const [notesSlide3, setNotesSlide3] = useState("");
  const [notesSlide4, setNotesSlide4] = useState("");
  const [notesSlide5, setNotesSlide5] = useState("");
  const [notesSlide6, setNotesSlide6] = useState("");
  const [notesSlide7, setNotesSlide7] = useState("");
  const [closingText, setClosingText] = useState("THANK YOU...");

  // 2 Separate Header Logos: Danantara & Pelindo
  const [logoDanantaraData, setLogoDanantaraData] = useState("");
  const [logoPelindoData, setLogoPelindoData] = useState("");
  const [shipImageData, setShipImageData] = useState("");
  const [qrImageData, setQrImageData] = useState("");

  // Dynamic Multi-Slide Information (with per-photo notes under Photo #1, #2, #3)
  const [infoSlides, setInfoSlides] = useState<PptInfoSlide[]>([
    {
      id: 1,
      title: "INFORMATION",
      subtitle: "TINDAK LANJUT OPERASIONAL & YOKOTEN",
      followUp:
        "Telah dilakukan kegiatan Yokoten kepada Personil Operasi (Driver) Group A, selanjutnya akan dilakukan untuk Group B & C",
      photos: ["", "", ""],
      photoNotes: [
        "Telah dilakukan kegiatan Yokoten kepada Personil Operasi (Driver) Group A, selanjutnya akan dilakukan untuk Group B & C",
        "",
        "",
      ],
    },
  ]);
  const [generating, setGenerating] = useState(false);

  // Studio PPT Draft & Auto-Save System
  const [drafts, setDrafts] = useState<PptDraftRecord[]>([]);
  const [activeDraftId, setActiveDraftId] = useState<number | null>(null);
  const [activeDraftName, setActiveDraftName] = useState<string>("");
  const [draftModalOpen, setDraftModalOpen] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [draftNameInput, setDraftNameInput] = useState("");
  const [savingDraft, setSavingDraft] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string>("");
  const [draftNotice, setDraftNotice] = useState<string>("");
  const hydratedPeriodRef = useRef<string>("");

  const pt = PPT_THEMES[themeId] || PPT_THEMES.ocean;
  const storageKey = `rendal_ppt_autosave_${year}_${month}`;

  const flashNotice = (msg: string) => {
    setDraftNotice(msg);
    setTimeout(() => setDraftNotice(""), 4200);
  };

  const buildDraftPayload = (): PptDraftPayload => ({
    activeSlide,
    themeId,
    lineGroup,
    companyDisplayName,
    borKsopTarget,
    ushKsopTarget,
    etBtKsopTarget,
    yorKsopTarget,
    prevYearTotal,
    prevMonthTotal,
    yorRealStr,
    yorPredStr,
    yorRealPlan,
    yorRealActual,
    yorPredPlan,
    notesSlide3,
    notesSlide4,
    notesSlide5,
    notesSlide6,
    notesSlide7,
    closingText,
    logoDanantaraData,
    logoPelindoData,
    shipImageData,
    qrImageData,
    infoSlides,
  });

  const applyDraftPayload = (p: Partial<PptDraftPayload>) => {
    if (typeof p.themeId === "string" && PPT_THEMES[p.themeId]) setThemeId(p.themeId);
    if (typeof p.lineGroup === "string") setLineGroup(p.lineGroup);
    if (typeof p.companyDisplayName === "string") setCompanyDisplayName(p.companyDisplayName);
    if (typeof p.borKsopTarget === "number") setBorKsopTarget(p.borKsopTarget);
    if (typeof p.ushKsopTarget === "number") setUshKsopTarget(p.ushKsopTarget);
    if (typeof p.etBtKsopTarget === "number") setEtBtKsopTarget(p.etBtKsopTarget);
    if (typeof p.yorKsopTarget === "number") setYorKsopTarget(p.yorKsopTarget);
    if (typeof p.prevYearTotal === "string") setPrevYearTotal(p.prevYearTotal);
    if (typeof p.prevMonthTotal === "string") setPrevMonthTotal(p.prevMonthTotal);
    if (typeof p.yorRealStr === "string") setYorRealStr(p.yorRealStr);
    if (typeof p.yorPredStr === "string") setYorPredStr(p.yorPredStr);
    if (typeof p.yorRealPlan === "number") setYorRealPlan(p.yorRealPlan);
    if (typeof p.yorRealActual === "number") setYorRealActual(p.yorRealActual);
    if (typeof p.yorPredPlan === "number") setYorPredPlan(p.yorPredPlan);
    if (typeof p.notesSlide3 === "string") setNotesSlide3(p.notesSlide3);
    if (typeof p.notesSlide4 === "string") setNotesSlide4(p.notesSlide4);
    if (typeof p.notesSlide5 === "string") setNotesSlide5(p.notesSlide5);
    if (typeof p.notesSlide6 === "string") setNotesSlide6(p.notesSlide6);
    if (typeof p.notesSlide7 === "string") setNotesSlide7(p.notesSlide7);
    if (typeof p.closingText === "string") setClosingText(p.closingText);
    if (typeof p.logoDanantaraData === "string") setLogoDanantaraData(p.logoDanantaraData);
    if (typeof p.logoPelindoData === "string") setLogoPelindoData(p.logoPelindoData);
    if (typeof p.shipImageData === "string") setShipImageData(p.shipImageData);
    if (typeof p.qrImageData === "string") setQrImageData(p.qrImageData);
    if (Array.isArray(p.infoSlides) && p.infoSlides.length > 0) {
      setInfoSlides(
        p.infoSlides.map((sl, idx) => ({
          id: sl.id || idx + 1,
          title: sl.title || "INFORMATION",
          subtitle: sl.subtitle || "",
          followUp: sl.followUp || "",
          photos: [sl.photos?.[0] || "", sl.photos?.[1] || "", sl.photos?.[2] || ""],
          photoNotes: [
            sl.photoNotes?.[0] ?? sl.followUp ?? "",
            sl.photoNotes?.[1] || "",
            sl.photoNotes?.[2] || "",
          ],
        }))
      );
      if (typeof p.activeSlide === "number") {
        setActiveSlide(Math.max(1, Math.min(p.activeSlide, 9 + p.infoSlides.length)));
      }
    } else if (typeof p.activeSlide === "number") {
      setActiveSlide(Math.max(1, Math.min(p.activeSlide, 10)));
    }
  };

  const refreshDraftsList = async () => {
    try {
      const r = await apiFetch("/api/ppt-drafts?year=all&month=all");
      if (r.ok) {
        const d = await r.json();
        setDrafts(d.items || []);
        return (d.items || []) as PptDraftRecord[];
      }
    } catch {
      // ignore
    }
    return [] as PptDraftRecord[];
  };

  useEffect(() => {
    let active = true;
    const periodKey = `${year}-${month}`;
    hydratedPeriodRef.current = "";

    apiFetch(`/api/reports/summary?year=${year}&month=${month}`)
      .then((r) => r.json())
      .then((d) => {
        if (active) setReport(d);
      })
      .catch(() => {});

    apiFetch(`/api/nearmiss?year=${year}&month=${month}`)
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => {
        if (!active) return;
        const list = d.items || [];
        setNearMisses(list);
        if (list[0]) setPullNmId(list[0].id);
      })
      .catch(() => {});

    // Load saved drafts & automatically restore last in-progress work for this period
    refreshDraftsList().then((allDrafts) => {
      if (!active) return;
      const serverAuto = allDrafts.find(
        (dr) => dr.is_autosave === 1 && dr.period_year === year && dr.period_month === month
      );
      let restored = false;

      // Prefer localStorage if present & valid (instant latest edit), else server auto-save
      try {
        const rawLocal = localStorage.getItem(`rendal_ppt_autosave_${year}_${month}`);
        if (rawLocal) {
          const parsed = JSON.parse(rawLocal) as {
            savedAt?: number;
            activeDraftId?: number | null;
            activeDraftName?: string;
            payload?: PptDraftPayload;
          };
          const serverTs = serverAuto?.updated_at ? Date.parse(serverAuto.updated_at + "Z") : 0;
          const localTs = parsed.savedAt || 0;
          if (parsed.payload && (!serverAuto || localTs >= serverTs)) {
            applyDraftPayload(parsed.payload);
            setActiveDraftId(parsed.activeDraftId ?? null);
            setActiveDraftName(parsed.activeDraftName || "");
            if (localTs) {
              setLastSavedAt(
                new Date(localTs).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
              );
              setAutoSaveStatus("saved");
            }
            restored = true;
          }
        }
      } catch {
        // ignore storage parse error
      }

      if (!restored && serverAuto?.payload) {
        applyDraftPayload(serverAuto.payload);
        setActiveDraftId(null);
        setActiveDraftName("");
        setLastSavedAt(serverAuto.updated_at.slice(11, 19) || "Tersimpan");
        setAutoSaveStatus("saved");
      }

      // Enable auto-save after hydration finishes
      setTimeout(() => {
        if (active) hydratedPeriodRef.current = periodKey;
      }, 150);
    });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month]);

  const totalSlides = 9 + infoSlides.length;
  const isInfoSlide = activeSlide >= 9 && activeSlide < totalSlides;
  const infoIdx = activeSlide - 9;
  const curInfo = isInfoSlide ? infoSlides[infoIdx] : null;
  const isThankYouSlide = activeSlide === totalSlides;

  // Debounced Auto-Save (localStorage + Server SQLite) so switching menus never loses work
  useEffect(() => {
    const periodKey = `${year}-${month}`;
    if (hydratedPeriodRef.current !== periodKey) return;

    setAutoSaveStatus("saving");
    const timer = setTimeout(async () => {
      const payload = buildDraftPayload();
      const now = Date.now();
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({
            savedAt: now,
            activeDraftId,
            activeDraftName,
            payload,
          })
        );
      } catch {
        // localStorage full (e.g., many heavy photos) — server SQLite autosave handles it!
      }

      try {
        if (activeDraftId) {
          await apiFetch(`/api/ppt-drafts/${activeDraftId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: activeDraftName || undefined,
              period_year: year,
              period_month: month,
              shipping_line: lineGroup,
              theme_id: themeId,
              slide_count: 9 + infoSlides.length,
              payload,
            }),
          });
        }
        await apiFetch("/api/ppt-drafts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            is_autosave: true,
            period_year: year,
            period_month: month,
            shipping_line: lineGroup,
            theme_id: themeId,
            slide_count: 9 + infoSlides.length,
            payload,
          }),
        });
        setLastSavedAt(
          new Date(now).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
        );
        setAutoSaveStatus("saved");
      } catch {
        setAutoSaveStatus("saved");
      }
    }, 650);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeSlide,
    themeId,
    lineGroup,
    companyDisplayName,
    borKsopTarget,
    ushKsopTarget,
    etBtKsopTarget,
    yorKsopTarget,
    prevYearTotal,
    prevMonthTotal,
    yorRealStr,
    yorPredStr,
    yorRealPlan,
    yorRealActual,
    yorPredPlan,
    notesSlide3,
    notesSlide4,
    notesSlide5,
    notesSlide6,
    notesSlide7,
    closingText,
    logoDanantaraData,
    logoPelindoData,
    shipImageData,
    qrImageData,
    infoSlides,
    activeDraftId,
    activeDraftName,
  ]);

  const handleOpenSaveDraft = () => {
    const mLabel = MONTH_NAMES_ID[month - 1] || String(month);
    setDraftNameInput(activeDraftName || `Draft ${lineGroup} — ${mLabel} ${year}`);
    setSaveModalOpen(true);
  };

  const handleConfirmSaveDraft = async (asNewCopy = false) => {
    const cleanName = draftNameInput.trim() || `Draft ${lineGroup} ${month}/${year}`;
    setSavingDraft(true);
    try {
      const payload = buildDraftPayload();
      const shouldUpdate = Boolean(activeDraftId && !asNewCopy);
      const res = await apiFetch(
        shouldUpdate ? `/api/ppt-drafts/${activeDraftId}` : "/api/ppt-drafts",
        {
          method: shouldUpdate ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: cleanName,
            period_year: year,
            period_month: month,
            shipping_line: lineGroup,
            theme_id: themeId,
            slide_count: totalSlides,
            payload,
          }),
        }
      );
      if (res.ok) {
        const d = await res.json();
        if (d.item) {
          setActiveDraftId(d.item.id);
          setActiveDraftName(d.item.name);
        }
        await refreshDraftsList();
        setSaveModalOpen(false);
        setLastSavedAt(
          new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
        );
        setAutoSaveStatus("saved");
        flashNotice(`Draft "${cleanName}" berhasil disimpan ke database!`);
      }
    } finally {
      setSavingDraft(false);
    }
  };

  const handleLoadDraft = (dr: PptDraftRecord) => {
    applyDraftPayload(dr.payload || {});
    if (dr.is_autosave === 0) {
      setActiveDraftId(dr.id);
      setActiveDraftName(dr.name);
    } else {
      setActiveDraftId(null);
      setActiveDraftName("");
    }
    setDraftModalOpen(false);
    flashNotice(`Draft "${dr.name}" berhasil dimuat — silakan lanjutkan pengeditan.`);
  };

  const handleDeleteDraft = async (id: number, name: string) => {
    if (!confirm(`Hapus draft "${name}" secara permanen?`)) return;
    const res = await apiFetch(`/api/ppt-drafts/${id}`, { method: "DELETE" });
    if (res.ok) {
      if (activeDraftId === id) {
        setActiveDraftId(null);
        setActiveDraftName("");
      }
      await refreshDraftsList();
      flashNotice(`Draft "${name}" dihapus.`);
    }
  };

  const handleResetToDefault = () => {
    if (!confirm("Reset editor Studio PPT ke pengaturan awal? Draft yang sudah disimpan tetap aman.")) return;
    setActiveDraftId(null);
    setActiveDraftName("");
    setActiveSlide(1);
    setThemeId("ocean");
    setLineGroup("NYK LINE");
    setCompanyDisplayName("NYK LINE INDONESIA");
    setBorKsopTarget(70);
    setUshKsopTarget(140);
    setEtBtKsopTarget(70);
    setYorKsopTarget(65);
    setPrevYearTotal("24268");
    setPrevMonthTotal("21346");
    setYorRealStr(DEFAULT_YOR_REAL);
    setYorPredStr(DEFAULT_YOR_PRED);
    setYorRealPlan(38328);
    setYorRealActual(35144);
    setYorPredPlan(34641);
    setNotesSlide3("");
    setNotesSlide4("");
    setNotesSlide5("");
    setNotesSlide6("");
    setNotesSlide7("");
    setClosingText("THANK YOU...");
    setLogoDanantaraData("");
    setLogoPelindoData("");
    setShipImageData("");
    setQrImageData("");
    setInfoSlides([
      {
        id: 1,
        title: "INFORMATION",
        subtitle: "TINDAK LANJUT OPERASIONAL & YOKOTEN",
        followUp:
          "Telah dilakukan kegiatan Yokoten kepada Personil Operasi (Driver) Group A, selanjutnya akan dilakukan untuk Group B & C",
        photos: ["", "", ""],
        photoNotes: [
          "Telah dilakukan kegiatan Yokoten kepada Personil Operasi (Driver) Group A, selanjutnya akan dilakukan untuk Group B & C",
          "",
          "",
        ],
      },
    ]);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
    setDraftModalOpen(false);
    flashNotice("Editor Studio PPT direset ke template standar.");
  };

  const dynamicSlideList: [string, string, string][] = [
    ...FIXED_SLIDE_META,
    ...infoSlides.map((_, idx): [string, string, string] => [
      `${9 + idx}. Info${infoSlides.length > 1 ? ` #${idx + 1}` : ""}`,
      `Slide ${9 + idx} — Information #${idx + 1} (dari ${infoSlides.length})`,
      "Tambah slide Information sebanyak yang dibutuhkan, unggah 3 foto, dan isi catatan di bawah masing-masing foto.",
    ]),
    [
      `${totalSlides}. Thank You`,
      `Slide ${totalSlides} — Penutup & QR Code`,
      "Atur teks penutup dan unggah QR Code survei / kontak terminal.",
    ],
  ];

  const addInfoSlide = () => {
    const nextIdx = infoSlides.length + 1;
    setInfoSlides((prev) => [
      ...prev,
      {
        id: Date.now(),
        title: `INFORMATION (${nextIdx})`,
        subtitle: "",
        followUp: "Tindak lanjut PT Indonesia Kendaraan Terminal Tbk...",
        photos: ["", "", ""],
        photoNotes: ["Tindak lanjut PT Indonesia Kendaraan Terminal Tbk...", "", ""],
      },
    ]);
    setActiveSlide(8 + nextIdx);
  };

  const removeCurrentInfoSlide = () => {
    if (infoSlides.length <= 1 || !isInfoSlide) return;
    setInfoSlides((prev) => prev.filter((_, i) => i !== infoIdx));
    setActiveSlide((s) => Math.max(9, Math.min(s, 8 + infoSlides.length - 1)));
  };

  const updateCurrentInfo = (patch: Partial<PptInfoSlide>) => {
    if (!isInfoSlide) return;
    setInfoSlides((prev) =>
      prev.map((sl, i) => (i === infoIdx ? { ...sl, ...patch } : sl))
    );
  };

  const updatePhotoNote = (photoIdx: number, val: string) => {
    if (!curInfo) return;
    const nextNotes = [
      curInfo.photoNotes?.[0] ?? curInfo.followUp ?? "",
      curInfo.photoNotes?.[1] || "",
      curInfo.photoNotes?.[2] || "",
    ];
    nextNotes[photoIdx] = val;
    updateCurrentInfo({
      photoNotes: nextNotes,
      ...(photoIdx === 0 ? { followUp: val } : {}),
    });
  };

  const pullNearMissIntoInfo = () => {
    const nm = nearMisses.find((x) => x.id === pullNmId);
    if (!nm || !curInfo) return;
    const nextPhotos = [...(curInfo.photos || ["", "", ""])];
    if (nm.before_photo) nextPhotos[0] = nm.before_photo;
    if (nm.after_photo) nextPhotos[1] = nm.after_photo;
    const mainFollowUp = `${nm.corrective_action || nm.description}${nm.report_no ? ` [No. BA: ${nm.report_no}]` : ""}`;
    const note2 = nm.after_photo
      ? `Bukti Tindak Lanjut PT IKT Tbk — Status: ${nm.status}${nm.closed_date ? ` (${nm.closed_date})` : ""}`
      : nm.preventive_action || `Status Tindak Lanjut: ${nm.status} (Tahap ${nm.followup_stage}/5)`;
    const note3 = nm.ikt_pic ? `PIC: ${nm.ikt_pic} (${nm.ikt_division})` : "";
    updateCurrentInfo({
      title: `INFORMATION — ${nm.code}`,
      subtitle: `${nm.vessel_name} V.${nm.voyage} (${nm.category}) • Status PT IKT: ${nm.status}`,
      followUp: mainFollowUp,
      photos: nextPhotos,
      photoNotes: [mainFollowUp, note2, note3],
    });
  };

  const handleLineChange = (val: string) => {
    setLineGroup(val);
    setCompanyDisplayName(`${val} INDONESIA`);
  };

  const handleUpload = async (file: File | undefined, cb: (url: string) => void) => {
    if (!file) return;
    const url = await readFileAsDataUrl(file);
    cb(url);
  };

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const parseNums = (s: string) =>
        s
          .split(/[,\s;]+/)
          .map((x) => Number(x.trim()))
          .filter((x) => Number.isFinite(x));

      const res = await apiFetch("/api/export/pptx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          year,
          month,
          shippingLineGroup: lineGroup,
          companyDisplayName,
          themeId,
          borKsopTarget,
          ushKsopTarget,
          etBtKsopTarget,
          yorKsopTarget,
          prevYearTotal: Number(prevYearTotal) || null,
          prevMonthTotal: Number(prevMonthTotal) || null,
          yorRealization: parseNums(yorRealStr),
          yorPrediction: parseNums(yorPredStr),
          yorRealPlan,
          yorRealActual,
          yorPredPlan,
          notesSlide3: notesSlide3 || undefined,
          notesSlide4: notesSlide4 || undefined,
          notesSlide5: notesSlide5 || undefined,
          notesSlide6: notesSlide6 || undefined,
          notesSlide7: notesSlide7 || undefined,
          closingText: closingText || undefined,
          logoDanantaraData: logoDanantaraData || undefined,
          logoPelindoData: logoPelindoData || undefined,
          shipImageData: shipImageData || undefined,
          qrImageData: qrImageData || undefined,
          infoSlides: infoSlides.map((sl) => ({
            title: sl.title,
            subtitle: sl.subtitle,
            followUp: sl.photoNotes?.[0] ?? sl.followUp,
            photos: sl.photos,
            photoNotes: sl.photoNotes,
          })),
        }),
      });
      if (!res.ok) throw new Error("Gagal membuat PPTX");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const monthUp = (MONTH_NAMES_ID[month - 1] || String(month)).toUpperCase();
      a.href = url;
      a.download = `SHIPPING_LINE_PERFORMANCE_${monthUp}_${year}_-_${lineGroup.replace(/\s+/g, "_")}_${themeId.toUpperCase()}.pptx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Gagal mengunduh PPTX");
    } finally {
      setGenerating(false);
    }
  };

  const selGroup = report?.pelayaran.find((p) => p.group === lineGroup);
  const monthLabel = MONTH_NAMES_ID[month - 1] || String(month);
  const monthUp = monthLabel.toUpperCase();
  const prevMonthName = MONTH_NAMES_ID[(month + 10) % 12] || "";
  const nextMonthLabel = `${(MONTH_NAMES_ID[month % 12] || "").toUpperCase()} ${month === 12 ? year + 1 : year}`;
  const totalBorPct = report ? Math.round(report.summary_totals.total_bor * 100) : 0;
  const sharePct =
    report && selGroup && report.summary_totals.grand_total > 0
      ? Math.round((selGroup.totals.grand_total / report.summary_totals.grand_total) * 100)
      : 0;

  // Derived auto-notes matching pptx-export.ts & PDF reference
  const etaInMonthAll = report ? report.daily_totals.reduce((a, b) => a + b, 0) : 0;
  const etaPrevMonthAll = report ? Math.max(0, report.vessels.length - etaInMonthAll) : 0;
  const wCounts = [0, 1, 2, 3, 4].map((i) => report?.weekly_totals[i]?.count ?? 0);
  const autoNotes3 =
    notesSlide3.trim() ||
    `Catatan :\n\n1. Jumlah E.T.A kapal di bulan ${monthLabel} ${year} mencapai ${etaInMonthAll} kunjungan kapal;\n2. Dari ${report?.vessels.length ?? 0} kapal yang tolak di bulan ${monthLabel}, ada ${etaPrevMonthAll} kapal E.T.A di bulan ${prevMonthName};\n3. Distribusi kapal per minggu di bulan ${monthLabel} sebagai berikut:\n   a. Minggu ke 1 = ${wCounts[0]} kapal;\n   b. Minggu ke 2 = ${wCounts[1]} kapal;\n   c. Minggu ke 3 = ${wCounts[2]} kapal;\n   d. Minggu ke 4 = ${wCounts[3]} kapal;\n   e. Minggu ke 4 ext = ${wCounts[4]} kapal.`;

  const lineEtaInMonth = (selGroup?.daily_eta || []).reduce((a, b) => a + b, 0);
  const monthPrefix = `${year}-${String(month).padStart(2, "0")}-`;
  const prevMonthLineVessels = (selGroup?.vessels || []).filter(
    (v) => !(v.eta_date || "").startsWith(monthPrefix)
  );
  const prevLinesText = prevMonthLineVessels.length
    ? prevMonthLineVessels
        .map((v) => `${v.vessel_name}. ${v.voyage} E.T.A di tanggal ${fmtDateID(v.eta_date, null)}`)
        .join("; ")
    : `Seluruh kapal ${lineGroup} tiba pada bulan ${monthLabel} ${year}`;
  const autoNotes4 =
    notesSlide4.trim() ||
    `Catatan :\n\n1. Total realisasi kapal ${lineGroup} bulan ini sebanyak ${selGroup?.vessels.length ?? 0} kunjungan (${lineEtaInMonth} E.T.A di bulan ${monthLabel});\n2. ${prevLinesText}.`;

  const lcCnt = selGroup?.sandar_counts["LEBIH CEPAT"] || 0;
  const osCnt = selGroup?.sandar_counts["ON SCHEDULE"] || 0;
  const dlCnt = selGroup?.sandar_counts["DELAY ETA"] || 0;
  const delayedList = (selGroup?.vessels || []).filter((v) => v.status_sandar.includes("DELAY"));
  const autoNotes5 =
    notesSlide5.trim() ||
    `Catatan :\n${
      delayedList.length
        ? delayedList.map((v, i) => `${i + 1}. ${v.vessel_name}. ${v.voyage} ${v.status_sandar};`).join("\n") + "\n"
        : ""
    }${delayedList.length + 1}. ${osCnt} Kapal ${lineGroup} On Schedule${lcCnt ? ` & ${lcCnt} Lebih Cepat` : ""}.`;

  const lineGrand = selGroup?.totals.grand_total || 0;
  const noteLines6 = [`1. Produksi di Bulan ${monthLabel} ${year} mencapai ${sharePct}% dibandingkan Pelayaran lainnya;`];
  const prevYrNum = Number(prevYearTotal) || 0;
  if (prevYrNum > 0) {
    const diff = Math.round(((lineGrand - prevYrNum) / prevYrNum) * 100);
    noteLines6.push(
      `2. Produksi di Bulan ${monthLabel} ${year} ${diff >= 0 ? "naik" : "turun"} ${Math.abs(diff)}% dibandingkan ${monthLabel} ${year - 1} (${prevYrNum.toLocaleString("id-ID")});`
    );
  }
  const prevMoNum = Number(prevMonthTotal) || 0;
  if (prevMoNum > 0) {
    const diff = Math.round(((lineGrand - prevMoNum) / prevMoNum) * 100);
    noteLines6.push(
      `${noteLines6.length + 1}. Produksi di Bulan ${monthLabel} ${year} ${diff >= 0 ? "naik" : "turun"} ${Math.abs(diff)}% dibandingkan ${prevMonthName} ${year} (${prevMoNum.toLocaleString("id-ID")}).`
    );
  }
  const autoNotes6 = notesSlide6.trim() || noteLines6.join("\n");

  const maffiVessels = (selGroup?.vessels || []).filter((v) => v.kpi.tot_maffi > 0 && v.kpi.ush < 170);
  const autoNotes7 =
    notesSlide7.trim() ||
    `Catatan :\n${
      maffiVessels.length
        ? maffiVessels
            .map(
              (v, i) =>
                `${i + 1}. ${v.vessel_name}. ${v.voyage} USH ${Math.round(v.kpi.ush)} karena terdapat muatan/bongkaran MAFFI sebanyak ${v.kpi.tot_maffi} unit;`
            )
            .join("\n")
        : `1. Rata-rata USH ${lineGroup} bulan ${monthLabel} ${year} sebesar ${Math.round(selGroup?.averages.avg_ush || 0)} unit/jam (Target KSOP ${ushKsopTarget});\n2. Rata-rata ET/BT sebesar ${Math.round((selGroup?.averages.avg_et_bt || 0) * 100)}%.`
    }`;

  const yorRealParsed = parseYorNums(yorRealStr);
  const yorPredParsed = parseYorNums(yorPredStr);

  const renderShipGraphic = (height = 46) =>
    shipImageData ? (
      <img src={shipImageData} alt="Ship" style={{ height, objectFit: "contain", borderRadius: 6 }} />
    ) : (
      <svg viewBox="0 0 240 72" style={{ width: height * 3.1, height, opacity: 0.92, flexShrink: 0 }} aria-hidden="true">
        <path d="M18 49 L222 49 L206 63 L32 63 Z" fill={pt.darkRowHex} />
        <path d="M28 49 L28 22 L196 22 L212 49 Z" fill={pt.pillHex} />
        <rect x="44" y="10" width="46" height="12" rx="2" fill="#FFFFFF" opacity="0.92" />
        <rect x="172" y="8" width="14" height="14" rx="2" fill={pt.hiHex} />
        <line x1="42" y1="31" x2="188" y2="31" stroke="#FFFFFF" strokeWidth="2" opacity="0.45" />
        <line x1="42" y1="40" x2="196" y2="40" stroke="#FFFFFF" strokeWidth="2" opacity="0.35" />
        <path d="M8 65 Q60 59 120 65 T232 65" fill="none" stroke="#FFFFFF" strokeWidth="2.4" opacity="0.55" />
      </svg>
    );

  const safeIdx = Math.max(0, Math.min(activeSlide - 1, dynamicSlideList.length - 1));
  const [, slideTitle, slideDesc] = dynamicSlideList[safeIdx];

  const namedDraftsCount = drafts.filter((d) => d.is_autosave === 0).length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Studio Generator PowerPoint (.pptx) — {totalSlides} Slide ({monthLabel} {year})</h1>
          <p>
            Pilih 6 tema presentasi instan, dual logo Danantara &amp; Pelindo, multi-slide Information, serta <strong>Auto-Save Draft</strong> agar pekerjaan tidak hilang saat berpindah menu.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <select
            className="select"
            style={{ width: "auto", fontWeight: 700 }}
            value={lineGroup}
            onChange={(e) => handleLineChange(e.target.value)}
          >
            {MAJOR_LINE_GROUPS.map((g) => (
              <option key={g} value={g}>
                Pelayaran: {g}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              refreshDraftsList();
              setDraftModalOpen(true);
            }}
          >
            <FolderOpen size={15} />
            <span>Draft ({namedDraftsCount})</span>
          </button>
          <button type="button" className="btn btn-outline" onClick={handleOpenSaveDraft}>
            <Save size={15} />
            <span>{activeDraftId ? "Update Draft" : "Simpan Draft"}</span>
          </button>
          <button type="button" className="btn btn-outline" onClick={addInfoSlide}>
            <Plus size={15} />
            <span>Tambah Slide Info</span>
          </button>
          <button
            id="btn-generate-pptx"
            className="btn btn-primary"
            onClick={handleGenerate}
            disabled={generating}
          >
            <Presentation size={16} />
            <span>{generating ? `Menyusun ${totalSlides} Slide...` : `Download PPTX (${totalSlides} Slide)`}</span>
          </button>
        </div>
      </div>

      {/* AUTO-SAVE & ACTIVE DRAFT STATUS STRIP */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 12,
          padding: "8px 14px",
          borderRadius: 10,
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          fontSize: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontWeight: 700,
              color: autoSaveStatus === "saving" ? "var(--warning)" : "var(--success)",
            }}
          >
            {autoSaveStatus === "saving" ? <Clock size={14} /> : <CheckCircle2 size={14} />}
            {autoSaveStatus === "saving"
              ? "Menyimpan perubahan otomatis..."
              : lastSavedAt
              ? `Auto-save aktif • Tersimpan otomatis pukul ${lastSavedAt}`
              : "Auto-save aktif — aman berpindah menu kapan saja"}
          </span>
          {activeDraftName && (
            <span className="badge badge-info">Draft Aktif: {activeDraftName}</span>
          )}
        </div>
        {draftNotice && (
          <span style={{ fontWeight: 700, color: "#10B981" }}>✓ {draftNotice}</span>
        )}
      </div>

      {/* 6-THEME SWITCHER STRIP */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700 }}>
            <Palette size={16} />
            <span>Tema Presentasi PPT:</span>
            <span className="badge badge-info">{pt.name}</span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {Object.values(PPT_THEMES).map((t) => {
              const active = t.id === pt.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setThemeId(t.id)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "6px 12px",
                    borderRadius: 999,
                    cursor: "pointer",
                    fontSize: 12.5,
                    fontWeight: active ? 800 : 600,
                    background: active ? "var(--accent-soft, rgba(14,165,233,0.14))" : "var(--bg-subtle)",
                    color: active ? "var(--accent, #0284c7)" : "var(--text)",
                    border: active ? "2px solid var(--accent, #0284c7)" : "1px solid var(--border)",
                    transition: "all 150ms ease",
                  }}
                >
                  <span style={{ display: "inline-flex", gap: 3 }}>
                    {t.sw.map((hex, i) => (
                      <span
                        key={i}
                        style={{
                          width: 11,
                          height: 11,
                          borderRadius: 999,
                          background: hex,
                          border: "1px solid rgba(15,23,42,0.22)",
                        }}
                      />
                    ))}
                  </span>
                  <span>{t.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="ppt-studio-grid">
        {/* LEFT: LIVE PREVIEW & DYNAMIC SLIDE SELECTOR */}
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div className="card-title">Pratinjau Langsung — Slide {activeSlide} / {totalSlides} • {pt.name}</div>
            <div style={{ display: "flex", gap: 6 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setActiveSlide((s) => (s > 1 ? s - 1 : totalSlides))}
              >
                <ChevronLeft size={14} /> Prev
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setActiveSlide((s) => (s < totalSlides ? s + 1 : 1))}
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          </div>
          <div className="card-body">
            <div className="slide-filmstrip">
              {dynamicSlideList.map(([shortName], idx) => (
                <button
                  key={`${shortName}-${idx}`}
                  type="button"
                  className={`slide-pill ${activeSlide === idx + 1 ? "active" : ""}`}
                  onClick={() => setActiveSlide(idx + 1)}
                >
                  {shortName}
                </button>
              ))}
            </div>

            <div className="slide-canvas-preview" style={{ background: pt.bgCss, border: pt.isDark ? "1px solid rgba(255,255,255,0.14)" : "1px solid #cbd5e1" }}>
              {/* Top Header Row: Title + Dual-Logo White Header Pill */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 10, position: "relative", zIndex: 2 }}>
                <div style={{ lineHeight: 1.1 }}>
                  {activeSlide !== 1 && !isThankYouSlide && (
                    <>
                      <div style={{ fontSize: 19, fontWeight: 900, color: pt.titleHex, textShadow: pt.titleShadow, letterSpacing: "0.2px" }}>
                        {activeSlide === 2
                          ? "VESSEL ACTIVITY"
                          : activeSlide === 3
                          ? "TREND OF E.T.A"
                          : activeSlide === 4
                          ? `E.T.A ${lineGroup}`
                          : activeSlide === 5
                          ? `PUNCTUALITY ${lineGroup}`
                          : activeSlide === 6
                          ? "TRAFFIC & MARKET SHARE"
                          : activeSlide === 7
                          ? "USH & ET/BT"
                          : activeSlide === 8
                          ? "YOR"
                          : curInfo?.title || "INFORMATION"}
                      </div>
                      <div style={{ fontSize: 15, fontWeight: 900, color: pt.titleHex, textShadow: pt.titleShadow, marginTop: 2 }}>
                        {activeSlide === 8
                          ? "REALIZATION & PREDICTION"
                          : isInfoSlide
                          ? curInfo?.subtitle || ""
                          : `${monthUp} ${year}`}
                      </div>
                    </>
                  )}
                </div>

                {/* Dual-Logo Header Pill: Danantara (Left) | Pelindo (Right) */}
                <div
                  style={{
                    background: "#fff",
                    padding: "5px 12px",
                    borderRadius: 10,
                    fontSize: 11.5,
                    fontWeight: 800,
                    color: "#0f2942",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    border: "1px solid #e2e8f0",
                    boxShadow: "0 2px 8px rgba(15,23,42,0.08)",
                    flexShrink: 0,
                  }}
                >
                  <div style={{ minWidth: 74, display: "flex", justifyContent: "center" }}>
                    {logoDanantaraData ? (
                      <img src={logoDanantaraData} alt="Logo Danantara" style={{ height: 24, maxWidth: 96, objectFit: "contain" }} />
                    ) : (
                      <div style={{ textAlign: "center", lineHeight: 1.05 }}>
                        <div style={{ fontSize: 11.5, fontWeight: 900, color: "#0F172A" }}>Danantara</div>
                        <div style={{ fontSize: 8.5, fontWeight: 700, color: "#64748B" }}>Indonesia</div>
                      </div>
                    )}
                  </div>
                  <span style={{ width: 1, height: 20, background: "#cbd5e1" }} />
                  <div style={{ minWidth: 78, display: "flex", justifyContent: "center" }}>
                    {logoPelindoData ? (
                      <img src={logoPelindoData} alt="Logo Pelindo" style={{ height: 24, maxWidth: 112, objectFit: "contain" }} />
                    ) : (
                      <img src="/images/pelindo-ipcc-logo.png" alt="Pelindo Multi Terminal — IPCC" style={{ height: 24, maxWidth: 112, objectFit: "contain" }} />
                    )}
                  </div>
                </div>
              </div>

              {/* SLIDE 1: COVER (Exact PDF geometric composition) */}
              {activeSlide === 1 && (
                <div style={{ position: "relative", padding: "10px 8px 4px", flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: 345 }}>
                  {/* Decorative blue top circle & translucent rounded panel */}
                  <div
                    style={{
                      position: "absolute",
                      top: -22,
                      left: 92,
                      width: 56,
                      height: 56,
                      borderRadius: "50%",
                      background: pt.pillHex,
                      opacity: 0.92,
                      pointerEvents: "none",
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      top: 42,
                      left: 16,
                      width: 136,
                      height: 190,
                      borderRadius: 24,
                      background: pt.isDark ? "rgba(255,255,255,0.12)" : "rgba(226,232,240,0.82)",
                      pointerEvents: "none",
                    }}
                  />

                  <div style={{ position: "relative", zIndex: 2, paddingLeft: 56, paddingTop: 50 }}>
                    <div style={{ fontSize: 32, fontWeight: 900, color: pt.coverH1Hex, lineHeight: 1.12 }}>
                      Shipping Line<br />Performance Review
                    </div>
                    <div style={{ fontSize: 30, fontWeight: 900, color: pt.titleHex, textShadow: pt.titleShadow, marginTop: 12 }}>
                      {companyDisplayName}
                    </div>
                    <div style={{ position: "relative", display: "inline-flex", alignItems: "center", marginTop: 22 }}>
                      <span
                        style={{
                          position: "absolute",
                          left: -14,
                          width: 44,
                          height: 44,
                          borderRadius: "50%",
                          background: "#FFFFFF",
                          opacity: pt.isDark ? 0.92 : 0.96,
                        }}
                      />
                      <span style={{ position: "relative", zIndex: 1, fontSize: 21, fontWeight: 900, color: pt.pillHex, paddingLeft: 4 }}>
                        {monthLabel} {year}
                      </span>
                    </div>
                  </div>

                  <div style={{ position: "relative", zIndex: 2, display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 18, gap: 12 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 800, color: pt.subTextHex }}>©RenDal_IKT</span>
                    {renderShipGraphic(64)}
                  </div>
                </div>
              )}

              {/* SLIDE 2: VESSEL ACTIVITY + RIGHT BAR CHART + BOTTOM BOR PILL */}
              {activeSlide === 2 && report && (
                <div style={{ display: "flex", flexDirection: "column", gap: 10, flex: 1, justifyContent: "space-between" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "92px minmax(0, 1fr) minmax(0, 1.25fr)", gap: 10, alignItems: "center" }}>
                    <div
                      style={{
                        background: pt.pillHex,
                        color: pt.pillTextHex,
                        borderRadius: 16,
                        padding: "16px 8px",
                        textAlign: "center",
                        fontWeight: 900,
                        boxShadow: "0 4px 12px rgba(0,0,0,0.16)",
                      }}
                    >
                      <div className="mono" style={{ fontSize: 26, lineHeight: 1.05 }}>{report.summary_totals.count}</div>
                      <div style={{ fontSize: 11.5, marginTop: 4, lineHeight: 1.2 }}>Vessel<br />Activity</div>
                    </div>

                    <div style={{ background: "#fff", borderRadius: 6, overflow: "hidden", color: "#0f172a", border: `1.5px solid ${pt.pillHex}` }}>
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th style={{ background: pt.pillHex, color: pt.pillTextHex, fontSize: 10 }}>SHIPPING LINE</th>
                            <th className="center" style={{ background: pt.pillHex, color: pt.pillTextHex, fontSize: 10 }}>VESSEL ACTIVITY</th>
                          </tr>
                        </thead>
                        <tbody>
                          {report.pelayaran.map((p) => {
                            const isSel = p.group === lineGroup;
                            return (
                              <tr key={p.group} style={{ background: isSel ? pt.hiHex : "#fff", color: isSel ? pt.hiTextHex : "#0f172a" }}>
                                <td style={{ fontWeight: 800, color: "inherit", fontSize: 10.5 }}>{p.group}</td>
                                <td className="center mono" style={{ fontWeight: 800, color: "inherit", fontSize: 10.5 }}>{p.totals.count}</td>
                              </tr>
                            );
                          })}
                          <tr style={{ background: pt.pillHex, color: pt.pillTextHex }}>
                            <td style={{ fontWeight: 900, color: "inherit", fontSize: 10.5 }}>TOTAL</td>
                            <td className="center mono" style={{ fontWeight: 900, color: "inherit", fontSize: 10.5 }}>{report.summary_totals.count}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <Slide2VesselActivityChart
                      pelayaran={report.pelayaran}
                      selectedLine={lineGroup}
                      hiHex={pt.hiHex}
                    />
                  </div>

                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                    <div style={{ width: 90 }} />
                    <div
                      style={{
                        background: pt.pillHex,
                        color: pt.pillTextHex,
                        borderRadius: 999,
                        padding: "7px 26px",
                        textAlign: "center",
                        fontSize: 11.5,
                        fontWeight: 800,
                        lineHeight: 1.35,
                        boxShadow: "0 4px 10px rgba(0,0,0,0.16)",
                      }}
                    >
                      <div>STANDAR BOR KSOP = {borKsopTarget} %</div>
                      <div>BOR IKT (Internasional) = {totalBorPct} %</div>
                    </div>
                    {renderShipGraphic(42)}
                  </div>
                </div>
              )}

              {/* SLIDE 3: TREND OF E.T.A (ALL LINES) — PILL + DAILY STACKED CHART + NOTES */}
              {activeSlide === 3 && report && (
                <div style={{ display: "grid", gridTemplateColumns: "88px minmax(0, 1.45fr) minmax(0, 1fr)", gap: 10, alignItems: "stretch", flex: 1 }}>
                  <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 10 }}>
                    <div
                      style={{
                        background: pt.pillHex,
                        color: pt.pillTextHex,
                        borderRadius: 16,
                        padding: "16px 8px",
                        textAlign: "center",
                        fontWeight: 900,
                        boxShadow: "0 4px 12px rgba(0,0,0,0.16)",
                      }}
                    >
                      <div className="mono" style={{ fontSize: 26, lineHeight: 1.05 }}>{etaInMonthAll}</div>
                      <div style={{ fontSize: 11, marginTop: 4, lineHeight: 1.2 }}>Vessel<br />Calls</div>
                    </div>
                    {renderShipGraphic(36)}
                  </div>

                  <Slide3EtaAllChart report={report} />

                  <div
                    style={{
                      background: pt.pillHex,
                      color: pt.pillTextHex,
                      borderRadius: 18,
                      padding: "12px 14px",
                      fontSize: 10.5,
                      lineHeight: 1.45,
                      whiteSpace: "pre-line",
                      fontWeight: 700,
                      boxShadow: "0 4px 12px rgba(0,0,0,0.16)",
                    }}
                  >
                    {autoNotes3}
                  </div>
                </div>
              )}

              {/* SLIDE 4: E.T.A [SELECTED LINE] — PER-VESSEL DAILY CHART + PILL & NOTES */}
              {activeSlide === 4 && selGroup && report && (
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.65fr) minmax(0, 1fr)", gap: 10, alignItems: "stretch", flex: 1 }}>
                  <Slide4EtaLineChart
                    vessels={selGroup.vessels}
                    year={year}
                    month={month}
                    daysInMonth={report.days_in_month}
                  />

                  <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                    <div
                      style={{
                        background: pt.pillHex,
                        color: pt.pillTextHex,
                        borderRadius: 16,
                        padding: "12px 22px",
                        textAlign: "center",
                        fontWeight: 900,
                        boxShadow: "0 4px 12px rgba(0,0,0,0.16)",
                      }}
                    >
                      <div className="mono" style={{ fontSize: 24, lineHeight: 1.05 }}>{lineEtaInMonth}</div>
                      <div style={{ fontSize: 11, marginTop: 2, lineHeight: 1.2 }}>Vessel<br />Calls</div>
                    </div>

                    <div
                      style={{
                        width: "100%",
                        background: pt.pillHex,
                        color: pt.pillTextHex,
                        borderRadius: 16,
                        padding: "12px 14px",
                        fontSize: 10.8,
                        lineHeight: 1.45,
                        whiteSpace: "pre-line",
                        fontWeight: 700,
                        flex: 1,
                        display: "flex",
                        alignItems: "center",
                      }}
                    >
                      {autoNotes4}
                    </div>

                    <div style={{ alignSelf: "flex-end" }}>{renderShipGraphic(40)}</div>
                  </div>
                </div>
              )}

              {/* SLIDE 5: PUNCTUALITY — TABLE + DARK 3-BAR CHART + NOTES */}
              {activeSlide === 5 && selGroup && (
                <div style={{ display: "flex", flexDirection: "column", gap: 10, flex: 1, justifyContent: "space-between" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.75fr) minmax(0, 1fr)", gap: 10, alignItems: "center" }}>
                    <div style={{ background: "#fff", borderRadius: 6, overflow: "hidden", color: "#0f172a", border: `1.5px solid ${pt.pillHex}` }}>
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th style={{ background: pt.pillHex, color: pt.pillTextHex, fontSize: 9.8 }}>VESSEL</th>
                            <th className="center" style={{ background: pt.pillHex, color: pt.pillTextHex, fontSize: 9.8 }}>E.T.A</th>
                            <th className="center" style={{ background: pt.pillHex, color: pt.pillTextHex, fontSize: 9.8 }}>A.T.A</th>
                            <th className="center" style={{ background: pt.pillHex, color: pt.pillTextHex, fontSize: 9.8 }}>INFORMATION</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selGroup.vessels.map((v) => (
                            <tr key={v.id}>
                              <td style={{ fontWeight: 800, fontSize: 10 }}>{v.vessel_name}. {v.voyage}</td>
                              <td className="center mono" style={{ fontSize: 9.5, whiteSpace: "nowrap" }}>{fmtDateID(v.eta_date, v.eta_time)}</td>
                              <td className="center mono" style={{ fontSize: 9.5, whiteSpace: "nowrap" }}>{fmtDateID(v.ata_date, v.ata_time)}</td>
                              <td className="center" style={{ fontWeight: 800, fontSize: 9.8, color: v.status_sandar.includes("DELAY") ? "#be123c" : "#0f172a" }}>
                                {v.status_sandar}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <Slide5PunctualityChart
                      lebihCepat={lcCnt}
                      onSchedule={osCnt}
                      delayEta={dlCnt}
                      accentHex={pt.pillHex}
                    />
                  </div>

                  <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
                    <div
                      style={{
                        flex: 1,
                        background: pt.pillHex,
                        color: pt.pillTextHex,
                        borderRadius: 16,
                        padding: "10px 14px",
                        fontSize: 11,
                        lineHeight: 1.45,
                        whiteSpace: "pre-line",
                        fontWeight: 700,
                      }}
                    >
                      {autoNotes5}
                    </div>
                    {renderShipGraphic(46)}
                  </div>
                </div>
              )}

              {/* SLIDE 6: TRAFFIC & MARKET SHARE — TABLE + SHIP'S WHEEL CHART + NOTES */}
              {activeSlide === 6 && selGroup && report && (
                <div style={{ display: "flex", flexDirection: "column", gap: 10, flex: 1, justifyContent: "space-between" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.7fr) minmax(0, 1fr)", gap: 10, alignItems: "center" }}>
                    <div style={{ background: "#fff", borderRadius: 6, overflow: "hidden", color: "#0f172a", border: `1.5px solid ${pt.pillHex}` }}>
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th style={{ background: pt.pillHex, color: pt.pillTextHex, fontSize: 9.8 }}>VESSEL</th>
                            <th className="right" style={{ background: pt.pillHex, color: pt.pillTextHex, fontSize: 9.8 }}>DISCHARGE</th>
                            <th className="right" style={{ background: pt.pillHex, color: pt.pillTextHex, fontSize: 9.8 }}>LOADING</th>
                            <th className="right" style={{ background: pt.pillHex, color: pt.pillTextHex, fontSize: 9.8 }}>TOTAL</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selGroup.vessels.map((v) => (
                            <tr key={v.id}>
                              <td style={{ fontWeight: 800, fontSize: 10 }}>{v.vessel_name}. {v.voyage}</td>
                              <td className="right mono" style={{ fontSize: 10 }}>{v.kpi.act_disc_total ? v.kpi.act_disc_total.toLocaleString("id-ID") : "-"}</td>
                              <td className="right mono" style={{ fontSize: 10 }}>{v.kpi.act_load_total ? v.kpi.act_load_total.toLocaleString("id-ID") : "-"}</td>
                              <td className="right mono" style={{ fontWeight: 800, fontSize: 10 }}>{v.kpi.act_grand_total.toLocaleString("id-ID")}</td>
                            </tr>
                          ))}
                          <tr style={{ background: pt.pillHex, color: pt.pillTextHex }}>
                            <td style={{ fontWeight: 900, color: "inherit", fontSize: 10 }}>TOTAL {lineGroup}</td>
                            <td className="right mono" style={{ fontWeight: 900, color: "inherit", fontSize: 10 }}>{selGroup.totals.disc_total.toLocaleString("id-ID")}</td>
                            <td className="right mono" style={{ fontWeight: 900, color: "inherit", fontSize: 10 }}>{selGroup.totals.load_total.toLocaleString("id-ID")}</td>
                            <td className="right mono" style={{ fontWeight: 900, color: "inherit", fontSize: 10 }}>{selGroup.totals.grand_total.toLocaleString("id-ID")}</td>
                          </tr>
                          <tr style={{ background: pt.darkRowHex, color: "#FFFFFF" }}>
                            <td style={{ fontWeight: 900, color: "inherit", fontSize: 10 }}>TRAFFIC IKT</td>
                            <td className="right mono" style={{ fontWeight: 900, color: "inherit", fontSize: 10 }}>{report.summary_totals.disc_total.toLocaleString("id-ID")}</td>
                            <td className="right mono" style={{ fontWeight: 900, color: "inherit", fontSize: 10 }}>{report.summary_totals.load_total.toLocaleString("id-ID")}</td>
                            <td className="right mono" style={{ fontWeight: 900, color: "inherit", fontSize: 10 }}>{report.summary_totals.grand_total.toLocaleString("id-ID")}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <Slide6ShipWheelChart
                      lineGroup={lineGroup}
                      sharePct={sharePct}
                      hiHex={pt.hiHex}
                    />
                  </div>

                  <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
                    <div
                      style={{
                        flex: 1,
                        background: pt.pillHex,
                        color: pt.pillTextHex,
                        borderRadius: 16,
                        padding: "10px 14px",
                        fontSize: 10.8,
                        lineHeight: 1.45,
                        whiteSpace: "pre-line",
                        fontWeight: 700,
                      }}
                    >
                      {autoNotes6}
                    </div>
                    {renderShipGraphic(46)}
                  </div>
                </div>
              )}

              {/* SLIDE 7: USH & ET/BT — LEFT TABLE + NOTES | RIGHT DUAL LINE CHARTS */}
              {activeSlide === 7 && selGroup && (
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.15fr)", gap: 12, alignItems: "stretch", flex: 1 }}>
                  <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 10 }}>
                    <div style={{ background: "#fff", borderRadius: 6, overflow: "hidden", color: "#0f172a", border: `1.5px solid ${pt.pillHex}` }}>
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th style={{ background: pt.pillHex, color: pt.pillTextHex, fontSize: 10 }}>VESSEL</th>
                            <th className="center" style={{ background: pt.pillHex, color: pt.pillTextHex, fontSize: 10 }}>USH</th>
                            <th className="center" style={{ background: pt.pillHex, color: pt.pillTextHex, fontSize: 10 }}>ET/BT</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selGroup.vessels.map((v) => (
                            <tr key={v.id}>
                              <td style={{ fontWeight: 800, fontSize: 10 }}>{v.vessel_name}. {v.voyage}</td>
                              <td className="center mono" style={{ fontWeight: 800, fontSize: 10, color: v.kpi.ush < ushKsopTarget ? "#be123c" : "#0f172a" }}>
                                {Math.round(v.kpi.ush)}
                              </td>
                              <td className="center mono" style={{ fontWeight: 700, fontSize: 10 }}>
                                {Math.round(v.kpi.et_bt_ratio * 100)}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div
                      style={{
                        background: pt.pillHex,
                        color: pt.pillTextHex,
                        borderRadius: 16,
                        padding: "10px 14px",
                        fontSize: 10.6,
                        lineHeight: 1.45,
                        whiteSpace: "pre-line",
                        fontWeight: 700,
                      }}
                    >
                      {autoNotes7}
                    </div>
                  </div>

                  <Slide7UshEtBtCharts
                    vessels={selGroup.vessels}
                    ushKsop={ushKsopTarget}
                    etBtKsop={etBtKsopTarget}
                  />
                </div>
              )}

              {/* SLIDE 8: YOR REALIZATION (YELLOW) & PREDICTION (ORANGE) LINE CHARTS */}
              {activeSlide === 8 && (
                <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
                  <Slide8YorCharts
                    realValues={yorRealParsed}
                    predValues={yorPredParsed}
                    ksopTarget={yorKsopTarget}
                    monthUp={monthUp}
                    year={year}
                    nextMonthLabel={nextMonthLabel}
                    realPlan={yorRealPlan}
                    realActual={yorRealActual}
                    predPlan={yorPredPlan}
                    borderHex={pt.pillHex}
                  />
                </div>
              )}

              {/* SLIDE 9+: INFORMATION — 3 Photos with Individual Notes Boxes Below Each Photo */}
              {isInfoSlide && curInfo && (
                <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 8, flex: 1 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.15fr) minmax(0, 1fr) minmax(0, 1fr)", gap: 10, alignItems: "stretch", flex: 1 }}>
                    {[0, 1, 2].map((i) => {
                      const noteText =
                        i === 0
                          ? curInfo.photoNotes?.[0] ?? curInfo.followUp
                          : curInfo.photoNotes?.[i] || "";
                      const hasNote = Boolean(noteText.trim());
                      return (
                        <div key={i} style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
                          {curInfo.photos?.[i] ? (
                            <div
                              style={{
                                height: 178,
                                borderRadius: 8,
                                background: pt.isDark ? "rgba(15, 23, 42, 0.55)" : "rgba(255, 255, 255, 0.78)",
                                border: pt.isDark ? "1px solid rgba(255,255,255,0.16)" : "1px solid rgba(15,23,42,0.14)",
                                padding: 4,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                overflow: "hidden",
                              }}
                            >
                              <img
                                src={curInfo.photos[i]}
                                alt={`Foto ${i + 1}`}
                                style={{ width: "100%", height: "100%", objectFit: "contain", borderRadius: 6, display: "block" }}
                              />
                            </div>
                          ) : (
                            <div
                              style={{
                                height: 178,
                                borderRadius: 8,
                                border: "2px dashed #64748b",
                                background: "rgba(255,255,255,0.78)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: 11.5,
                                fontWeight: 700,
                                color: "#475569",
                              }}
                            >
                              Foto Dokumentasi #{i + 1}
                            </div>
                          )}

                          {/* Individual Note Box underneath each photo */}
                          <div
                            style={{
                              background: hasNote || i === 0 ? pt.pillHex : "rgba(15, 23, 42, 0.16)",
                              color: hasNote || i === 0 ? pt.pillTextHex : pt.isDark ? "rgba(255,255,255,0.75)" : "#0f172a",
                              border: hasNote || i === 0 ? "none" : "1.5px dashed rgba(15,23,42,0.32)",
                              borderRadius: 16,
                              padding: "10px 12px",
                              fontSize: 10.8,
                              fontWeight: 700,
                              textAlign: "center",
                              lineHeight: 1.4,
                              whiteSpace: "pre-line",
                              minHeight: 96,
                              flex: 1,
                              display: "flex",
                              flexDirection: "column",
                              justifyContent: "center",
                            }}
                          >
                            <div style={{ marginBottom: 3, opacity: 0.92 }}>
                              {i === 0 ? "Tindak Lanjut :" : `Catatan Foto ${i + 1} :`}
                            </div>
                            <div style={{ fontStyle: hasNote ? "normal" : "italic", opacity: hasNote ? 1 : 0.72 }}>
                              {hasNote ? noteText : `Tulis catatan Foto #${i + 1} di panel kanan...`}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ alignSelf: "flex-end" }}>{renderShipGraphic(36)}</div>
                </div>
              )}

              {/* SLIDE 10 (LAST): THANK YOU — DECORATIVE SHAPES + QR + SHIP */}
              {isThankYouSlide && (
                <div style={{ position: "relative", flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: 345, padding: "12px 10px 4px" }}>
                  <div
                    style={{
                      position: "absolute",
                      top: -16,
                      left: 96,
                      width: 56,
                      height: 56,
                      borderRadius: "50%",
                      background: pt.pillHex,
                      opacity: 0.75,
                      pointerEvents: "none",
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      top: 48,
                      left: 20,
                      width: 138,
                      height: 185,
                      borderRadius: 24,
                      background: pt.isDark ? "rgba(255,255,255,0.14)" : "rgba(148,179,209,0.72)",
                      pointerEvents: "none",
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      bottom: 52,
                      left: 18,
                      width: 44,
                      height: 44,
                      borderRadius: "50%",
                      background: "#FFFFFF",
                      opacity: 0.9,
                      pointerEvents: "none",
                    }}
                  />

                  <div style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", justifyContent: "space-between", flex: 1, paddingLeft: 66, paddingRight: 28, gap: 20 }}>
                    <div style={{ fontSize: 40, fontWeight: 900, color: pt.titleHex, textShadow: pt.titleShadow, letterSpacing: "0.5px" }}>
                      {closingText || "THANK YOU..."}
                    </div>
                    <div
                      style={{
                        width: 136,
                        height: 136,
                        borderRadius: 8,
                        background: "#fff",
                        border: `2px solid ${pt.darkRowHex}`,
                        padding: 8,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        textAlign: "center",
                        fontSize: 11,
                        fontWeight: 800,
                        color: "#0f2942",
                        flexShrink: 0,
                        boxShadow: "0 6px 16px rgba(0,0,0,0.16)",
                      }}
                    >
                      {qrImageData ? (
                        <img src={qrImageData} alt="QR" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                      ) : (
                        "QR CODE\n(Upload di kanan)"
                      )}
                    </div>
                  </div>

                  <div style={{ position: "relative", zIndex: 2, display: "flex", justifyContent: "flex-end" }}>
                    {renderShipGraphic(54)}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: SLIDE-AWARE CONTEXTUAL INSPECTOR */}
        <div className="card" style={{ marginBottom: 0, position: "sticky", top: 82 }}>
          <div className="card-header" style={{ flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
            <span className="badge badge-info">Penyesuaian Kontekstual • Slide {activeSlide}/{totalSlides}</span>
            <div className="card-title">{slideTitle}</div>
            <div className="card-sub">{slideDesc}</div>
          </div>
          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {activeSlide === 1 && (
              <>
                <div className="field">
                  <label>Pilih Shipping Line</label>
                  <select className="select" value={lineGroup} onChange={(e) => handleLineChange(e.target.value)}>
                    {MAJOR_LINE_GROUPS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Judul Pelayaran di Cover</label>
                  <input className="input" value={companyDisplayName} onChange={(e) => setCompanyDisplayName(e.target.value)} />
                </div>
                <div className="field">
                  <label>Logo 1 — Danantara Indonesia (Kiri Header)</label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <label className="btn btn-outline btn-sm" style={{ flex: 1, cursor: "pointer" }}>
                      <Upload size={14} /> {logoDanantaraData ? "Ganti Logo Danantara ✓" : "Upload Logo Danantara"}
                      <input type="file" accept="image/*" hidden onChange={(e) => handleUpload(e.target.files?.[0], setLogoDanantaraData)} />
                    </label>
                    {logoDanantaraData && (
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => setLogoDanantaraData("")}>Hapus</button>
                    )}
                  </div>
                </div>
                <div className="field">
                  <label>Logo 2 — Pelindo / IPCC (Kanan Header)</label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <label className="btn btn-outline btn-sm" style={{ flex: 1, cursor: "pointer" }}>
                      <Upload size={14} /> {logoPelindoData ? "Ganti Logo Pelindo ✓" : "Upload Logo Pelindo"}
                      <input type="file" accept="image/*" hidden onChange={(e) => handleUpload(e.target.files?.[0], setLogoPelindoData)} />
                    </label>
                    {logoPelindoData && (
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => setLogoPelindoData("")}>Hapus</button>
                    )}
                  </div>
                </div>
                <div className="field">
                  <label>Foto / Siluet Kapal (Pojok Kanan Bawah)</label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <label className="btn btn-outline btn-sm" style={{ flex: 1, cursor: "pointer" }}>
                      <Upload size={14} /> {shipImageData ? "Ganti Foto Kapal ✓" : "Upload Foto Kapal"}
                      <input type="file" accept="image/*" hidden onChange={(e) => handleUpload(e.target.files?.[0], setShipImageData)} />
                    </label>
                    {shipImageData && (
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => setShipImageData("")}>Hapus</button>
                    )}
                  </div>
                </div>
              </>
            )}

            {activeSlide === 2 && (
              <>
                <div className="field">
                  <label>Pelayaran Disorot Hijau</label>
                  <select className="select" value={lineGroup} onChange={(e) => handleLineChange(e.target.value)}>
                    {MAJOR_LINE_GROUPS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Standar BOR KSOP (%)</label>
                  <input type="number" className="input mono" value={borKsopTarget} onChange={(e) => setBorKsopTarget(Number(e.target.value) || 70)} />
                </div>
                <div style={{ padding: 12, borderRadius: 8, background: "var(--bg-subtle)", fontSize: 12.5 }}>
                  <div>Realisasi BOR IKT: <strong className="mono">{totalBorPct}%</strong></div>
                  <div>Target KSOP: <strong className="mono">{borKsopTarget}%</strong></div>
                </div>
              </>
            )}

            {activeSlide === 3 && (
              <div className="field">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <label>Catatan Slide 3 (Opsional Override)</label>
                  {notesSlide3 && <button type="button" className="btn btn-outline btn-sm" onClick={() => setNotesSlide3("")}>Reset Otomatis</button>}
                </div>
                <textarea className="textarea" rows={6} value={notesSlide3} onChange={(e) => setNotesSlide3(e.target.value)} placeholder="Kosongkan untuk catatan otomatis dari data ETA bulanan..." />
              </div>
            )}

            {activeSlide === 4 && (
              <>
                <div className="field">
                  <label>Shipping Line</label>
                  <select className="select" value={lineGroup} onChange={(e) => handleLineChange(e.target.value)}>
                    {MAJOR_LINE_GROUPS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <label>Catatan Slide 4 (Opsional Override)</label>
                    {notesSlide4 && <button type="button" className="btn btn-outline btn-sm" onClick={() => setNotesSlide4("")}>Reset Otomatis</button>}
                  </div>
                  <textarea className="textarea" rows={5} value={notesSlide4} onChange={(e) => setNotesSlide4(e.target.value)} placeholder="Kosongkan untuk catatan otomatis jadwal ETA..." />
                </div>
              </>
            )}

            {activeSlide === 5 && (
              <div className="field">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <label>Catatan Punctuality Slide 5</label>
                  {notesSlide5 && <button type="button" className="btn btn-outline btn-sm" onClick={() => setNotesSlide5("")}>Reset Otomatis</button>}
                </div>
                <textarea className="textarea" rows={5} value={notesSlide5} onChange={(e) => setNotesSlide5(e.target.value)} placeholder="Otomatis terisi jumlah On Schedule & kapal Delay..." />
              </div>
            )}

            {activeSlide === 6 && (
              <>
                <div className="form-grid">
                  <div className="field">
                    <label>Produksi Tahun Lalu (YoY)</label>
                    <input type="number" className="input mono" value={prevYearTotal} onChange={(e) => setPrevYearTotal(e.target.value)} />
                  </div>
                  <div className="field">
                    <label>Produksi Bulan Lalu (MoM)</label>
                    <input type="number" className="input mono" value={prevMonthTotal} onChange={(e) => setPrevMonthTotal(e.target.value)} />
                  </div>
                </div>
                <div className="field">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <label>Catatan Slide 6 (Opsional Override)</label>
                    {notesSlide6 && <button type="button" className="btn btn-outline btn-sm" onClick={() => setNotesSlide6("")}>Reset Otomatis</button>}
                  </div>
                  <textarea className="textarea" rows={4} value={notesSlide6} onChange={(e) => setNotesSlide6(e.target.value)} placeholder="Kosongkan untuk hitung % YoY & MoM otomatis..." />
                </div>
              </>
            )}

            {activeSlide === 7 && (
              <>
                <div className="form-grid">
                  <div className="field">
                    <label>Standar KSOP USH</label>
                    <input type="number" className="input mono" value={ushKsopTarget} onChange={(e) => setUshKsopTarget(Number(e.target.value) || 140)} />
                  </div>
                  <div className="field">
                    <label>Standar KSOP ET/BT (%)</label>
                    <input type="number" className="input mono" value={etBtKsopTarget} onChange={(e) => setEtBtKsopTarget(Number(e.target.value) || 70)} />
                  </div>
                </div>
                <div className="field">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <label>Catatan USH &amp; MAFFI Slide 7</label>
                    {notesSlide7 && <button type="button" className="btn btn-outline btn-sm" onClick={() => setNotesSlide7("")}>Reset Otomatis</button>}
                  </div>
                  <textarea className="textarea" rows={5} value={notesSlide7} onChange={(e) => setNotesSlide7(e.target.value)} placeholder="Otomatis mendeteksi kapal bermuatan MAFFI..." />
                </div>
              </>
            )}

            {activeSlide === 8 && (
              <>
                <div className="form-grid">
                  <div className="field">
                    <label>Standar KSOP YOR (%)</label>
                    <input type="number" className="input mono" value={yorKsopTarget} onChange={(e) => setYorKsopTarget(Number(e.target.value) || 65)} />
                  </div>
                  <div className="field">
                    <label>Plan Bulan Ini</label>
                    <input type="number" className="input mono" value={yorRealPlan} onChange={(e) => setYorRealPlan(Number(e.target.value))} />
                  </div>
                  <div className="field">
                    <label>Realisasi Bulan Ini</label>
                    <input type="number" className="input mono" value={yorRealActual} onChange={(e) => setYorRealActual(Number(e.target.value))} />
                  </div>
                  <div className="field">
                    <label>Plan Bulan Depan</label>
                    <input type="number" className="input mono" value={yorPredPlan} onChange={(e) => setYorPredPlan(Number(e.target.value))} />
                  </div>
                </div>
                <div className="field">
                  <label>YOR Realisasi Harian % (pisahkan koma)</label>
                  <textarea className="textarea mono" rows={2} value={yorRealStr} onChange={(e) => setYorRealStr(e.target.value)} />
                </div>
                <div className="field">
                  <label>YOR Prediksi Bulan Depan % (pisahkan koma)</label>
                  <textarea className="textarea mono" rows={2} value={yorPredStr} onChange={(e) => setYorPredStr(e.target.value)} />
                </div>
              </>
            )}

            {isInfoSlide && curInfo && (
              <>
                <div style={{ display: "flex", gap: 6 }}>
                  <button type="button" className="btn btn-primary btn-sm" style={{ flex: 1, justifyContent: "center" }} onClick={addInfoSlide}>
                    <Plus size={14} /> Tambah Slide Info
                  </button>
                  {infoSlides.length > 1 && (
                    <button type="button" className="btn btn-danger btn-sm" onClick={removeCurrentInfoSlide}>
                      <Trash2 size={14} /> Hapus Slide
                    </button>
                  )}
                </div>

                {nearMisses.length > 0 && (
                  <div style={{ padding: 10, borderRadius: 10, background: "var(--bg-subtle)", border: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 6 }}>
                    <label style={{ fontSize: 12, fontWeight: 700, color: "var(--nx-bar1)" }}>Tarik Otomatis dari Laporan Near-Miss</label>
                    <div style={{ display: "flex", gap: 6 }}>
                      <select className="select" style={{ flex: 1, fontSize: 12 }} value={pullNmId} onChange={(e) => setPullNmId(Number(e.target.value))}>
                        {nearMisses.map((nm) => (
                          <option key={nm.id} value={nm.id}>{nm.code} • {nm.vessel_name} ({nm.status})</option>
                        ))}
                      </select>
                      <button type="button" className="btn btn-outline btn-sm" onClick={pullNearMissIntoInfo}>
                        Isi Slide
                      </button>
                    </div>
                  </div>
                )}

                <div className="field">
                  <label>Judul Slide Information</label>
                  <input className="input" value={curInfo.title} onChange={(e) => updateCurrentInfo({ title: e.target.value })} />
                </div>
                <div className="field">
                  <label>Subjudul / Topik</label>
                  <input className="input" value={curInfo.subtitle} onChange={(e) => updateCurrentInfo({ subtitle: e.target.value })} />
                </div>
                {[0, 1, 2].map((i) => {
                  const noteVal =
                    i === 0
                      ? curInfo.photoNotes?.[0] ?? curInfo.followUp ?? ""
                      : curInfo.photoNotes?.[i] || "";
                  return (
                    <div
                      key={i}
                      style={{
                        padding: 10,
                        borderRadius: 10,
                        background: "var(--bg-subtle)",
                        border: "1px solid var(--border)",
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      <div className="field" style={{ marginBottom: 0 }}>
                        <label>Foto Dokumentasi Lapangan #{i + 1}</label>
                        <div style={{ display: "flex", gap: 6 }}>
                          <label className="btn btn-outline btn-sm" style={{ flex: 1, cursor: "pointer" }}>
                            <Upload size={14} /> {curInfo.photos?.[i] ? `Ganti Foto #${i + 1} ✓` : `Upload Foto #${i + 1}`}
                            <input
                              type="file"
                              accept="image/*"
                              hidden
                              onChange={(e) =>
                                handleUpload(e.target.files?.[0], (url) => {
                                  const next = [...(curInfo.photos || ["", "", ""])];
                                  next[i] = url;
                                  updateCurrentInfo({ photos: next });
                                })
                              }
                            />
                          </label>
                          {curInfo.photos?.[i] && (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => {
                                const next = [...(curInfo.photos || ["", "", ""])];
                                next[i] = "";
                                updateCurrentInfo({ photos: next });
                              }}
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="field" style={{ marginBottom: 0 }}>
                        <label style={{ fontSize: 11.5 }}>
                          {i === 0
                            ? "Catatan Foto #1 (Tindak Lanjut PT IKT Tbk)"
                            : `Catatan di bawah Foto #${i + 1}`}
                        </label>
                        <textarea
                          className="textarea"
                          rows={2}
                          value={noteVal}
                          onChange={(e) => updatePhotoNote(i, e.target.value)}
                          placeholder={
                            i === 0
                              ? "Tulis uraian tindak lanjut PT IKT Tbk..."
                              : `Opsional — tulis keterangan untuk Foto #${i + 1}...`
                          }
                        />
                      </div>
                    </div>
                  );
                })}
              </>
            )}

            {isThankYouSlide && (
              <>
                <div className="field">
                  <label>Teks Penutup Slide {totalSlides}</label>
                  <input className="input" value={closingText} onChange={(e) => setClosingText(e.target.value)} />
                </div>
                <div className="field">
                  <label>QR Code Penutup</label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <label className="btn btn-outline btn-sm" style={{ flex: 1, cursor: "pointer" }}>
                      <Upload size={14} /> {qrImageData ? "Ganti QR Code ✓" : "Upload QR Code"}
                      <input type="file" accept="image/*" hidden onChange={(e) => handleUpload(e.target.files?.[0], setQrImageData)} />
                    </label>
                    {qrImageData && (
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => setQrImageData("")}>Hapus</button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* SAVE NAMED DRAFT MODAL */}
      {saveModalOpen && (
        <div
          className="nx-modal-bg"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSaveModalOpen(false);
          }}
        >
          <div className="nx-modal-card" style={{ maxWidth: 460, display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 800 }}>Simpan Draft Presentasi PPT</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Tersimpan permanen di database — aman berpindah menu atau dilanjutkan lain waktu.
                </div>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setSaveModalOpen(false)}>
                <X size={15} />
              </button>
            </div>
            <div className="field">
              <label>Nama Draft Presentasi</label>
              <input
                className="input"
                value={draftNameInput}
                onChange={(e) => setDraftNameInput(e.target.value)}
                placeholder={`Contoh: Draft ${lineGroup} — ${monthLabel} ${year}`}
                autoFocus
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setSaveModalOpen(false)}>
                Batal
              </button>
              {activeDraftId && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={savingDraft}
                  onClick={() => handleConfirmSaveDraft(true)}
                >
                  Simpan sebagai Draft Baru
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={savingDraft}
                onClick={() => handleConfirmSaveDraft(false)}
              >
                <Save size={14} /> {savingDraft ? "Menyimpan..." : activeDraftId ? "Perbarui Draft" : "Simpan Draft"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DRAFT MANAGER MODAL */}
      {draftModalOpen && (
        <div
          className="nx-modal-bg"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDraftModalOpen(false);
          }}
        >
          <div className="nx-modal-card" style={{ maxWidth: 720, display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--border)", paddingBottom: 10 }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 800 }}>Daftar Draft Studio PPT</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Pilih draft yang ingin dilanjutkan kembali, termasuk hasil Auto-Save terakhir.
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={handleResetToDefault}>
                  <RotateCcw size={14} /> Reset Default
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setDraftModalOpen(false)}>
                  <X size={15} />
                </button>
              </div>
            </div>

            {drafts.length === 0 ? (
              <div style={{ textAlign: "center", padding: "32px 16px", color: "var(--text-muted)", fontSize: 13 }}>
                Belum ada draft PPT tersimpan. Mulai edit slide atau klik <strong>Simpan Draft</strong>.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: "58vh", overflowY: "auto" }}>
                {drafts.map((dr) => {
                  const th = PPT_THEMES[dr.theme_id] || PPT_THEMES.ocean;
                  const mName = MONTH_NAMES_ID[(dr.period_month || 1) - 1] || dr.period_month;
                  const isCurrent = activeDraftId === dr.id;
                  return (
                    <div
                      key={dr.id}
                      style={{
                        padding: "12px 14px",
                        borderRadius: 12,
                        border: isCurrent ? "2px solid var(--accent)" : "1px solid var(--border)",
                        background: "var(--bg-subtle)",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0, flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <span style={{ fontWeight: 800, fontSize: 14, color: "var(--text-primary)" }}>
                            {dr.name}
                          </span>
                          {dr.is_autosave === 1 && (
                            <span className="badge badge-warning">AUTO-SAVE</span>
                          )}
                          {isCurrent && (
                            <span className="badge badge-success">AKTIF</span>
                          )}
                        </div>
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontSize: 12, color: "var(--text-secondary)", alignItems: "center" }}>
                          <span>{dr.shipping_line}</span>
                          <span>•</span>
                          <span>{mName} {dr.period_year}</span>
                          <span>•</span>
                          <span>{dr.slide_count} Slide</span>
                          <span>•</span>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <span style={{ width: 9, height: 9, borderRadius: 99, background: th.sw[1], display: "inline-block" }} />
                            {th.name}
                          </span>
                          <span>•</span>
                          <span className="mono" style={{ fontSize: 11 }}>{dr.updated_at.replace("T", " ").slice(0, 16)}</span>
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleLoadDraft(dr)}
                        >
                          Lanjutkan Draft
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteDraft(dr.id, dr.name)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function PptPage() {
  return (
    <AppShell title="Studio Generator PPT">
      <PptGeneratorContent />
    </AppShell>
  );
}
