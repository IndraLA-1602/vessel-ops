"use client";

import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Palette, Plus, Presentation, Trash2, Upload } from "lucide-react";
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
import { MAJOR_LINE_GROUPS, MONTH_NAMES_ID, NearMissRecord, PptInfoSlide } from "@/lib/types";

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

  // Dynamic Multi-Slide Information
  const [infoSlides, setInfoSlides] = useState<PptInfoSlide[]>([
    {
      id: 1,
      title: "INFORMATION",
      subtitle: "TINDAK LANJUT OPERASIONAL & YOKOTEN",
      followUp:
        "Telah dilakukan kegiatan Yokoten kepada Personil Operasi (Driver) Group A, selanjutnya akan dilakukan untuk Group B & C",
      photos: ["", "", ""],
    },
  ]);
  const [generating, setGenerating] = useState(false);

  const pt = PPT_THEMES[themeId] || PPT_THEMES.ocean;

  useEffect(() => {
    apiFetch(`/api/reports/summary?year=${year}&month=${month}`)
      .then((r) => r.json())
      .then((d) => setReport(d))
      .catch(() => {});
    apiFetch(`/api/nearmiss?year=${year}&month=${month}`)
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => {
        const list = d.items || [];
        setNearMisses(list);
        if (list[0]) setPullNmId(list[0].id);
      })
      .catch(() => {});
  }, [year, month]);

  const totalSlides = 9 + infoSlides.length;
  const isInfoSlide = activeSlide >= 9 && activeSlide < totalSlides;
  const infoIdx = activeSlide - 9;
  const curInfo = isInfoSlide ? infoSlides[infoIdx] : null;
  const isThankYouSlide = activeSlide === totalSlides;

  const dynamicSlideList: [string, string, string][] = [
    ...FIXED_SLIDE_META,
    ...infoSlides.map((_, idx): [string, string, string] => [
      `${9 + idx}. Info${infoSlides.length > 1 ? ` #${idx + 1}` : ""}`,
      `Slide ${9 + idx} — Information #${idx + 1} (dari ${infoSlides.length})`,
      "Tambah slide Information sebanyak yang dibutuhkan, tarik data dari Near-Miss, dan unggah 3 foto.",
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

  const pullNearMissIntoInfo = () => {
    const nm = nearMisses.find((x) => x.id === pullNmId);
    if (!nm || !curInfo) return;
    const nextPhotos = [...(curInfo.photos || ["", "", ""])];
    if (nm.before_photo) nextPhotos[0] = nm.before_photo;
    if (nm.after_photo) nextPhotos[1] = nm.after_photo;
    updateCurrentInfo({
      title: `INFORMATION — ${nm.code}`,
      subtitle: `${nm.vessel_name} V.${nm.voyage} (${nm.category}) • Status PT IKT: ${nm.status}`,
      followUp: `${nm.corrective_action || nm.description}${nm.report_no ? ` [No. BA: ${nm.report_no}]` : ""}`,
      photos: nextPhotos,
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
            followUp: sl.followUp,
            photos: sl.photos,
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

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Studio Generator PowerPoint (.pptx) — {totalSlides} Slide ({monthLabel} {year})</h1>
          <p>
            Pilih 6 tema presentasi instan (berlaku pada pratinjau &amp; file .pptx), dual logo Danantara &amp; Pelindo, serta multi-slide Information.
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

              {/* SLIDE 9+: INFORMATION (Exact PDF Asymmetric 1+2 Photo & Bottom-Left Tindak Lanjut Layout) */}
              {isInfoSlide && curInfo && (
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.05fr) minmax(0, 1.35fr)", gap: 12, alignItems: "center", flex: 1 }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {curInfo.photos?.[0] ? (
                      <div
                        style={{
                          height: 190,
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
                          src={curInfo.photos[0]}
                          alt="Foto 1"
                          style={{ width: "100%", height: "100%", objectFit: "contain", borderRadius: 6, display: "block" }}
                        />
                      </div>
                    ) : (
                      <div style={{ height: 190, borderRadius: 8, border: "2px dashed #64748b", background: "rgba(255,255,255,0.78)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11.5, fontWeight: 700, color: "#475569" }}>
                        Foto Dokumentasi #1
                      </div>
                    )}
                    <div
                      style={{
                        background: pt.pillHex,
                        color: pt.pillTextHex,
                        borderRadius: 20,
                        padding: "12px 14px",
                        fontSize: 11.5,
                        fontWeight: 700,
                        textAlign: "center",
                        lineHeight: 1.45,
                        whiteSpace: "pre-line",
                        minHeight: 105,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "center",
                      }}
                    >
                      <div style={{ marginBottom: 4 }}>Tindak Lanjut :</div>
                      <div>{curInfo.followUp}</div>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%", gap: 10 }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: "auto", marginBottom: "auto" }}>
                      {[1, 2].map((i) =>
                        curInfo.photos?.[i] ? (
                          <div
                            key={i}
                            style={{
                              height: 185,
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
                          <div key={i} style={{ height: 185, borderRadius: 8, border: "2px dashed #64748b", background: "rgba(255,255,255,0.78)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11.5, fontWeight: 700, color: "#475569" }}>
                            Foto Dokumentasi #{i + 1}
                          </div>
                        )
                      )}
                    </div>
                    <div style={{ alignSelf: "flex-end" }}>{renderShipGraphic(42)}</div>
                  </div>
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
                <div className="field">
                  <label>Teks Tindak Lanjut PT IKT Tbk</label>
                  <textarea className="textarea" rows={3} value={curInfo.followUp} onChange={(e) => updateCurrentInfo({ followUp: e.target.value })} />
                </div>
                {[0, 1, 2].map((i) => (
                  <div className="field" key={i}>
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
                ))}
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
