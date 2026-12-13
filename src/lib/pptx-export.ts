import fs from "fs";
import path from "path";
import PptxGenJS from "pptxgenjs";
import { buildMonthlyReport } from "./reports";
import { MAJOR_LINE_GROUPS, MONTH_NAMES_ID, VesselCallWithKPI } from "./types";

let cachedDefaultPelindoLogo: string | null | undefined;
function getDefaultPelindoLogoData(): string | undefined {
  if (cachedDefaultPelindoLogo !== undefined) {
    return cachedDefaultPelindoLogo || undefined;
  }
  try {
    const p = path.join(process.cwd(), "public", "images", "pelindo-ipcc-logo.png");
    if (fs.existsSync(p)) {
      const b64 = fs.readFileSync(p).toString("base64");
      cachedDefaultPelindoLogo = `data:image/png;base64,${b64}`;
      return cachedDefaultPelindoLogo;
    }
  } catch {
    // ignore fallback to text
  }
  cachedDefaultPelindoLogo = null;
  return undefined;
}

export interface PptxExportOptions {
  year: number;
  month: number;
  shippingLineGroup: string; // e.g. "NYK LINE"
  companyDisplayName?: string; // e.g. "NYK LINE INDONESIA"
  borKsopTarget?: number; // default 70
  ushKsopTarget?: number; // default 140
  etBtKsopTarget?: number; // default 70
  yorKsopTarget?: number; // default 65
  // Optional overrides / additional inputs
  prevYearTotal?: number | null; // e.g. 24268
  prevYearLabel?: string; // e.g. "November 2025"
  prevMonthTotal?: number | null; // e.g. 21346
  prevMonthLabel?: string; // e.g. "Oktober 2026"
  notesSlide3?: string;
  notesSlide4?: string;
  notesSlide5?: string;
  notesSlide6?: string;
  notesSlide7?: string;
  // Slide 8 YOR
  yorRealization?: number[]; // daily % values (0-100+)
  yorRealPlan?: number;
  yorRealActual?: number;
  yorPrediction?: number[]; // daily % values next month
  yorPredPlan?: number;
  yorPredMonthLabel?: string;
  // Slide 9+ Dynamic Multi-Slide Information & Photos
  followUpText?: string;
  infoPhotos?: string[]; // legacy single-slide fallback
  infoSlides?: { title?: string; subtitle?: string; followUp: string; photos?: string[]; photoNotes?: string[] }[];
  // Slide 1 & Closing Branding (2 separate header logos: Danantara + Pelindo)
  headerLogoData?: string; // legacy single logo fallback
  logoDanantaraData?: string; // base64 data URL (left header logo)
  logoPelindoData?: string; // base64 data URL (right header logo)
  shipImageData?: string; // base64 data URL
  qrImageData?: string; // base64 data URL
  closingText?: string;
  themeId?: string; // "ocean" | "navy_gold" | "minimal_white" | "midnight_violet" | "emerald_port" | "crimson_corp"
}

function getPptPalette(themeId?: string) {
  const base = {
    bgLight: "E6F6FC",
    yellowBar: "F7E314",
    redAlert: "E11D48",
    darkChart: "2A2D34",
    white: "FFFFFF",
    slate: "1E293B",
    muted: "475569",
    yorYellow: "FFF200",
    yorOrange: "FFA800",
  };
  switch (themeId) {
    case "navy_gold":
      return {
        ...base,
        bgOcean: "0D1E40",
        bgBand: "1E3A6E",
        bgBandTransparency: 55,
        isDark: true,
        navy: "CBD5E1",
        bluePill: "D97706",
        titleColor: "FBBF24",
        coverH1: "FFFFFF",
        blueDark: "0F172A",
        greenHi: "10B981",
        hiText: "FFFFFF",
        dotHex: "F59E0B",
        panelHex: "1E3A5F",
        closingDotHex: "F59E0B",
        closingPanelHex: "1E3A5F",
      };
    case "minimal_white":
      return {
        ...base,
        bgOcean: "F8FAFC",
        bgBand: "E2E8F0",
        bgBandTransparency: 72,
        isDark: false,
        navy: "475569",
        bluePill: "0369A1",
        titleColor: "0369A1",
        coverH1: "0F172A",
        blueDark: "0F172A",
        greenHi: "14B8A6",
        hiText: "FFFFFF",
        dotHex: "0369A1",
        panelHex: "E2E8F0",
        closingDotHex: "0EA5E9",
        closingPanelHex: "CBD5E1",
      };
    case "midnight_violet":
      return {
        ...base,
        bgOcean: "141738",
        bgBand: "312E81",
        bgBandTransparency: 55,
        isDark: true,
        navy: "C4B5FD",
        bluePill: "7C3AED",
        titleColor: "38BDF8",
        coverH1: "F8FAFC",
        blueDark: "1E1B4B",
        greenHi: "EC4899",
        hiText: "FFFFFF",
        dotHex: "EC4899",
        panelHex: "2E2A6E",
        closingDotHex: "38BDF8",
        closingPanelHex: "2E2A6E",
      };
    case "emerald_port":
      return {
        ...base,
        bgOcean: "09574B",
        bgBand: "115E59",
        bgBandTransparency: 55,
        isDark: true,
        navy: "A7F3D0",
        bluePill: "059669",
        titleColor: "FDE68A",
        coverH1: "FFFFFF",
        blueDark: "064E3B",
        greenHi: "84CC16",
        hiText: "0F172A",
        dotHex: "A3E635",
        panelHex: "115E59",
        closingDotHex: "34D399",
        closingPanelHex: "115E59",
      };
    case "crimson_corp":
      return {
        ...base,
        bgOcean: "F1F5F9",
        bgBand: "E2E8F0",
        bgBandTransparency: 68,
        isDark: false,
        navy: "334155",
        bluePill: "B91C1C",
        titleColor: "B91C1C",
        coverH1: "0F172A",
        blueDark: "1E293B",
        greenHi: "F59E0B",
        hiText: "0F172A",
        dotHex: "B91C1C",
        panelHex: "E2E8F0",
        closingDotHex: "DC2626",
        closingPanelHex: "CBD5E1",
      };
    default:
      return {
        ...base,
        bgOcean: "4CC3E8",
        bgBand: "2EA8D6",
        bgBandTransparency: 45,
        isDark: false,
        navy: "0A2666",
        bluePill: "0022EE",
        titleColor: "0022EE",
        coverH1: "0F172A",
        blueDark: "0F2942",
        greenHi: "16E028",
        hiText: "0F172A",
        dotHex: "0022EE",
        panelHex: "D1D5DB",
        closingDotHex: "4E7EB5",
        closingPanelHex: "94B3D1",
      };
  }
}

function fmtDateID(dateStr: string | null | undefined, timeStr: string | null | undefined): string {
  if (!dateStr) return "-";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  const d = m ? `${m[3]}-${m[2]}-${m[1]}` : dateStr;
  return timeStr ? `${d} / ${timeStr}` : d;
}

function fmtInt(n: number): string {
  return Math.round(n || 0).toLocaleString("id-ID");
}

function addSlideFrame(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  title: string,
  subtitle: string,
  opts: PptxExportOptions
) {
  const C = getPptPalette(opts.themeId);
  slide.background = { color: C.bgOcean };
  // Subtle translucent wave band for visual depth
  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 13.333,
    h: 7.5,
    fill: { color: C.bgBand, transparency: C.bgBandTransparency },
    line: { color: C.bgBand, transparency: 100 },
  });

  // Top-right white header pill housing 2 distinct logos: Danantara (left) | Pelindo (right)
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 8.2,
    y: 0.0,
    w: 5.15,
    h: 1.05,
    rectRadius: 0.14,
    fill: { color: C.white },
    line: { color: "CBD5E1", pt: 0.75 },
  });

  const pelindoLogo = opts.logoPelindoData || getDefaultPelindoLogoData();
  const hasDual = Boolean(opts.logoDanantaraData || pelindoLogo);
  if (hasDual) {
    if (opts.logoDanantaraData) {
      slide.addImage({
        data: opts.logoDanantaraData,
        x: 8.38,
        y: 0.14,
        w: 2.2,
        h: 0.76,
        sizing: { type: "contain", w: 2.2, h: 0.76 },
      });
    } else {
      slide.addText("Danantara\nIndonesia", {
        x: 8.32,
        y: 0.12,
        w: 2.3,
        h: 0.8,
        fontSize: 12,
        bold: true,
        color: "0F172A",
        align: "center",
        valign: "middle",
      });
    }
    slide.addShape(pptx.ShapeType.rect, {
      x: 10.74,
      y: 0.2,
      w: 0.02,
      h: 0.64,
      fill: { color: "CBD5E1" },
      line: { color: "CBD5E1" },
    });
    if (pelindoLogo) {
      slide.addImage({
        data: pelindoLogo,
        x: 10.88,
        y: 0.14,
        w: 2.25,
        h: 0.76,
        sizing: { type: "contain", w: 2.25, h: 0.76 },
      });
    } else {
      slide.addText(
        [
          { text: "PELINDO", options: { bold: true, color: "0284C7", fontSize: 14 } },
          { text: "\nIPCC TERMINAL KENDARAAN", options: { bold: true, color: "DC2626", fontSize: 8.5 } },
        ],
        { x: 10.82, y: 0.12, w: 2.4, h: 0.8, align: "center", valign: "middle" }
      );
    }
  } else if (opts.headerLogoData) {
    slide.addImage({
      data: opts.headerLogoData,
      x: 8.4,
      y: 0.12,
      w: 4.75,
      h: 0.82,
      sizing: { type: "contain", w: 4.75, h: 0.82 },
    });
  } else {
    slide.addText(
      [
        { text: "Danantara Indonesia  |  ", options: { bold: true, color: "0F172A", fontSize: 13 } },
        { text: "PELINDO", options: { bold: true, color: "0284C7", fontSize: 15 } },
        { text: "\nIPCC TERMINAL KENDARAAN", options: { bold: true, color: "DC2626", fontSize: 9.5 } },
      ],
      { x: 8.35, y: 0.15, w: 4.85, h: 0.8, align: "center", valign: "middle" }
    );
  }

  if (title) {
    slide.addText(title, {
      x: 0.45,
      y: 0.22,
      w: 7.5,
      h: 0.52,
      fontSize: 28,
      bold: true,
      color: C.titleColor,
      outline: C.isDark ? undefined : { size: 0.8, color: C.white },
      fontFace: "Calibri",
    });
  }
  if (subtitle) {
    slide.addText(subtitle, {
      x: 0.45,
      y: 0.72,
      w: 7.5,
      h: 0.42,
      fontSize: 24,
      bold: true,
      color: C.titleColor,
      outline: C.isDark ? undefined : { size: 0.8, color: C.white },
      fontFace: "Calibri",
    });
  }

  // Optional bottom-right ship illustration
  if (opts.shipImageData) {
    slide.addImage({
      data: opts.shipImageData,
      x: 10.35,
      y: 6.1,
      w: 2.7,
      h: 1.15,
      sizing: { type: "contain", w: 2.7, h: 1.15 },
    });
  }
}

export async function generatePerformancePptxBuffer(
  opts: PptxExportOptions
): Promise<{ buffer: Buffer; filename: string }> {
  const C = getPptPalette(opts.themeId);
  const report = buildMonthlyReport(opts.year, opts.month);
  const monthLabel = MONTH_NAMES_ID[opts.month - 1] || String(opts.month);
  const monthUp = monthLabel.toUpperCase();
  const lineGroup = (opts.shippingLineGroup || "NYK LINE").toUpperCase();
  const displayLine = opts.companyDisplayName?.trim() || `${lineGroup} INDONESIA`;

  const selectedLine =
    report.pelayaran.find((p) => p.group.toUpperCase() === lineGroup) ||
    report.pelayaran[0];
  const lineVessels: VesselCallWithKPI[] = selectedLine?.vessels || [];
  const allVessels = report.vessels;

  const borKsop = opts.borKsopTarget ?? 70;
  const ushKsop = opts.ushKsopTarget ?? selectedLine?.ksop_target ?? 140;
  const etBtKsop = opts.etBtKsopTarget ?? 70;
  const yorKsop = opts.yorKsopTarget ?? 65;

  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE"; // 13.333 x 7.5 in
  pptx.author = "RenDal_IKT";
  pptx.title = `Shipping Line Performance Review - ${lineGroup} ${monthLabel} ${opts.year}`;

  // =========================================================================
  // SLIDE 1: COVER
  // =========================================================================
  const s1 = pptx.addSlide();
  addSlideFrame(pptx, s1, "", "", opts);
  s1.addShape(pptx.ShapeType.ellipse, {
    x: 1.85,
    y: 0.72,
    w: 1.0,
    h: 1.0,
    fill: { color: C.dotHex },
    line: { color: C.dotHex },
  });
  s1.addShape(pptx.ShapeType.roundRect, {
    x: 0.55,
    y: 2.0,
    w: 2.4,
    h: 3.15,
    rectRadius: 0.25,
    fill: { color: C.panelHex, transparency: 15 },
    line: { color: C.panelHex, transparency: 100 },
  });
  s1.addText("Shipping Line\nPerformance Review", {
    x: 1.45,
    y: 2.25,
    w: 8.6,
    h: 1.7,
    fontSize: 44,
    bold: true,
    color: C.coverH1,
    fontFace: "Calibri",
  });
  s1.addText(displayLine, {
    x: 1.45,
    y: 4.0,
    w: 9.2,
    h: 0.9,
    fontSize: 44,
    bold: true,
    color: C.titleColor,
    fontFace: "Calibri",
  });
  s1.addShape(pptx.ShapeType.ellipse, {
    x: 0.58,
    y: 5.38,
    w: 0.8,
    h: 0.8,
    fill: { color: C.white },
    line: { color: C.white },
  });
  s1.addText(`${monthLabel} ${opts.year}`, {
    x: 0.65,
    y: 5.5,
    w: 4.5,
    h: 0.6,
    fontSize: 28,
    bold: true,
    color: C.titleColor,
    fontFace: "Calibri",
  });
  s1.addText("©RenDal_IKT", {
    x: 0.2,
    y: 7.05,
    w: 2.5,
    h: 0.35,
    fontSize: 13,
    bold: true,
    color: C.navy,
  });

  // =========================================================================
  // SLIDE 2: VESSEL ACTIVITY
  // =========================================================================
  const s2 = pptx.addSlide();
  addSlideFrame(pptx, s2, "VESSEL ACTIVITY", `${monthUp} ${opts.year}`, opts);

  s2.addShape(pptx.ShapeType.roundRect, {
    x: 0.4,
    y: 1.9,
    w: 1.95,
    h: 2.0,
    rectRadius: 0.25,
    fill: { color: C.bluePill },
  });
  s2.addText(`${report.summary_totals.count}\nVessel\nActivity`, {
    x: 0.4,
    y: 2.05,
    w: 1.95,
    h: 1.7,
    fontSize: 22,
    bold: true,
    color: C.white,
    align: "center",
    valign: "middle",
  });

  const s2Rows: PptxGenJS.TableRow[] = [
    [
      { text: "SHIPPING LINE", options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "center" } },
      { text: "VESSEL ACTIVITY", options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "center" } },
    ],
    ...report.pelayaran.map((p) => {
      const isTarget = p.group.toUpperCase() === lineGroup;
      const fill = { color: isTarget ? C.greenHi : C.white };
      return [
        { text: p.group.replace(/\s+/g, " "), options: { bold: true, color: "0F172A", fill, align: "left" as const } },
        { text: String(p.totals.count), options: { bold: true, color: "0F172A", fill, align: "center" as const } },
      ];
    }),
    [
      { text: "TOTAL", options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "left" } },
      { text: String(report.summary_totals.count), options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "center" } },
    ],
  ];
  s2.addTable(s2Rows, {
    x: 2.65,
    y: 1.9,
    w: 4.75,
    colW: [2.45, 2.3],
    rowH: 0.4,
    fontSize: 13,
    border: { type: "solid", pt: 1, color: C.bluePill },
    fontFace: "Calibri",
  });

  // Bar Chart on dark panel with selected shipping line bar highlighted green + aligned VESSEL CALLS row
  s2.addShape(pptx.ShapeType.rect, {
    x: 7.75,
    y: 1.9,
    w: 5.2,
    h: 3.65,
    fill: { color: C.darkChart },
    line: { color: "475569", pt: 1 },
  });
  const s2Labels = report.pelayaran.map((p) =>
    p.group === "K LINE" ? "K LINE" : p.group.replace(" LINE", "")
  );
  const s2OtherVals = report.pelayaran.map((p) =>
    p.group.toUpperCase() === lineGroup ? 0 : p.totals.count
  );
  const s2SelectedVals = report.pelayaran.map((p) =>
    p.group.toUpperCase() === lineGroup ? p.totals.count : 0
  );
  // Align chart directly over the 7 numeric columns of the bottom table (x: 8.95, w: 3.9)
  s2.addChart(
    pptx.ChartType.bar,
    [
      { name: "OTHERS", labels: s2Labels, values: s2OtherVals },
      { name: lineGroup, labels: s2Labels, values: s2SelectedVals },
    ],
    {
      x: 8.92,
      y: 1.96,
      w: 3.96,
      h: 2.95,
      barDir: "col",
      barGrouping: "stacked",
      showTitle: true,
      title: "VESSEL ACTIVITY",
      titleColor: C.white,
      titleFontSize: 13,
      chartColors: [C.yellowBar, C.greenHi],
      dataLabelColor: C.white,
      showValue: true,
      catAxisLabelColor: C.white,
      catAxisLabelFontSize: 8,
      valAxisLabelColor: C.white,
      valAxisHidden: true,
      showLegend: false,
      plotArea: { fill: { color: C.darkChart } },
    }
  );
  const s2ChartRow: PptxGenJS.TableRow = [
    {
      text: "VESSEL CALLS",
      options: { bold: true, color: C.yellowBar, fill: { color: "1E2026" }, fontSize: 7.5, align: "left" },
    },
    ...report.pelayaran.map((p) => {
      const isTarget = p.group.toUpperCase() === lineGroup;
      return {
        text: p.totals.count > 0 ? String(p.totals.count) : "-",
        options: {
          bold: true,
          color: isTarget ? "0F172A" : C.white,
          fill: { color: isTarget ? C.greenHi : "1E2026" },
          fontSize: 8.5,
          align: "center" as const,
        },
      };
    }),
  ];
  const lineColW = 3.9 / Math.max(1, report.pelayaran.length);
  s2.addTable([s2ChartRow], {
    x: 7.85,
    y: 5.0,
    w: 5.0,
    colW: [1.1, ...report.pelayaran.map(() => lineColW)],
    rowH: 0.42,
    border: { type: "solid", pt: 0.75, color: "475569" },
    fontFace: "Calibri",
  });

  const borPct = Math.round(report.summary_totals.total_bor * 100);
  s2.addShape(pptx.ShapeType.roundRect, {
    x: 3.7,
    y: 5.85,
    w: 5.9,
    h: 0.85,
    rectRadius: 0.35,
    fill: { color: C.bluePill },
  });
  s2.addText(
    `STANDAR BOR KSOP = ${borKsop} %\nBOR IKT (Internasional) = ${borPct} %`,
    {
      x: 3.7,
      y: 5.85,
      w: 5.9,
      h: 0.85,
      fontSize: 15,
      bold: true,
      color: C.white,
      align: "center",
      valign: "middle",
    }
  );

  // =========================================================================
  // SLIDE 3: TREND OF E.T.A (ALL LINES)
  // =========================================================================
  const s3 = pptx.addSlide();
  addSlideFrame(pptx, s3, "TREND OF E.T.A", `${monthUp} ${opts.year}`, opts);

  const etaInMonthAll = report.daily_totals.reduce((a, b) => a + b, 0);
  const etaPrevMonthAll = Math.max(0, allVessels.length - etaInMonthAll);
  const prevMonthName = MONTH_NAMES_ID[(opts.month + 10) % 12];

  s3.addShape(pptx.ShapeType.roundRect, {
    x: 0.4,
    y: 1.9,
    w: 1.95,
    h: 2.0,
    rectRadius: 0.25,
    fill: { color: C.bluePill },
  });
  s3.addText(`${etaInMonthAll}\nVessel\nCalls`, {
    x: 0.4,
    y: 2.05,
    w: 1.95,
    h: 1.7,
    fontSize: 22,
    bold: true,
    color: C.white,
    align: "center",
    valign: "middle",
  });

  // Daily stacked bar chart across all shipping lines
  s3.addShape(pptx.ShapeType.rect, {
    x: 2.65,
    y: 1.9,
    w: 5.25,
    h: 3.8,
    fill: { color: C.darkChart },
  });
  const dayLabels = Array.from({ length: report.days_in_month }, (_, i) => String(i + 1));
  s3.addChart(
    pptx.ChartType.bar,
    report.pelayaran.map((p) => ({
      name: p.group,
      labels: dayLabels,
      values: p.daily_eta,
    })),
    {
      x: 2.7,
      y: 1.98,
      w: 5.15,
      h: 3.65,
      barDir: "col",
      barGrouping: "stacked",
      showTitle: true,
      title: "ESTIMATE TIME ARRIVAL",
      titleColor: C.white,
      titleFontSize: 12,
      chartColors: ["EAB308", "EF4444", "F97316", "22C55E", "38BDF8", "06B6D4", "A855F7"],
      catAxisLabelColor: C.white,
      catAxisLabelFontSize: 8,
      valAxisLabelColor: C.white,
      legendPos: "b",
      legendColor: C.white,
      legendFontSize: 8,
      plotArea: { fill: { color: C.darkChart } },
    }
  );

  const wCounts = [0, 1, 2, 3, 4].map((i) => report.weekly_totals[i]?.count ?? 0);
  const autoNotes3 =
    opts.notesSlide3?.trim() ||
    `Catatan :\n\n1. Jumlah E.T.A kapal di bulan ${monthLabel} ${opts.year} mencapai ${etaInMonthAll} kunjungan kapal;\n2. Dari ${allVessels.length} kapal yang tolak di bulan ${monthLabel}, ada ${etaPrevMonthAll} kapal E.T.A di bulan ${prevMonthName};\n3. Distribusi kapal per minggu di bulan ${monthLabel} sebagai berikut:\n   a. Minggu ke 1 = ${wCounts[0]} kapal;\n   b. Minggu ke 2 = ${wCounts[1]} kapal;\n   c. Minggu ke 3 = ${wCounts[2]} kapal;\n   d. Minggu ke 4 = ${wCounts[3]} kapal;\n   e. Minggu ke 4 ext = ${wCounts[4]} kapal.`;

  s3.addShape(pptx.ShapeType.roundRect, {
    x: 8.2,
    y: 1.9,
    w: 4.8,
    h: 4.35,
    rectRadius: 0.35,
    fill: { color: C.bluePill },
  });
  s3.addText(autoNotes3, {
    x: 8.45,
    y: 2.15,
    w: 4.35,
    h: 3.9,
    fontSize: 13,
    bold: true,
    color: C.white,
    valign: "top",
    fontFace: "Calibri",
  });

  // =========================================================================
  // SLIDE 4: E.T.A [SHIPPING LINE]
  // =========================================================================
  const s4 = pptx.addSlide();
  addSlideFrame(pptx, s4, `E.T.A ${lineGroup}`, `${monthUp} ${opts.year}`, opts);

  const lineEtaInMonth = (selectedLine?.daily_eta || []).reduce((a, b) => a + b, 0);
  const prevMonthLineVessels = lineVessels.filter((v) => {
    const d = v.eta_date || "";
    return !d.startsWith(`${opts.year}-${String(opts.month).padStart(2, "0")}-`);
  });

  s4.addShape(pptx.ShapeType.rect, {
    x: 0.25,
    y: 1.75,
    w: 7.75,
    h: 4.75,
    fill: { color: C.darkChart },
  });
  if (lineVessels.length > 0) {
    s4.addChart(
      pptx.ChartType.bar,
      lineVessels.map((v) => {
        const arr = new Array<number>(report.days_in_month).fill(0);
        const ref = v.eta_date || "";
        if (ref.startsWith(`${opts.year}-${String(opts.month).padStart(2, "0")}-`)) {
          const day = Number(ref.slice(8, 10));
          if (day >= 1 && day <= report.days_in_month) arr[day - 1] = 1;
        }
        return { name: `${v.vessel_name}. ${v.voyage}`, labels: dayLabels, values: arr };
      }),
      {
        x: 0.32,
        y: 1.85,
        w: 7.6,
        h: 4.55,
        barDir: "col",
        barGrouping: "stacked",
        showTitle: true,
        title: "ESTIMATE TIME ARRIVAL",
        titleColor: C.white,
        titleFontSize: 13,
        chartColors: ["EF4444", "EAB308", "22C55E", "F97316", "EC4899", "06B6D4", "FDE68A", "38BDF8"],
        catAxisLabelColor: C.white,
        catAxisLabelFontSize: 8.5,
        valAxisHidden: true,
        legendPos: "b",
        legendColor: C.white,
        legendFontSize: 8,
        plotArea: { fill: { color: C.darkChart } },
      }
    );
  }

  s4.addShape(pptx.ShapeType.roundRect, {
    x: 9.75,
    y: 1.75,
    w: 1.65,
    h: 1.55,
    rectRadius: 0.25,
    fill: { color: C.bluePill },
  });
  s4.addText(`${lineEtaInMonth}\nVessel\nCalls`, {
    x: 9.75,
    y: 1.85,
    w: 1.65,
    h: 1.35,
    fontSize: 19,
    bold: true,
    color: C.white,
    align: "center",
    valign: "middle",
  });

  const prevLinesText = prevMonthLineVessels.length
    ? prevMonthLineVessels
        .map((v) => `${v.vessel_name}. ${v.voyage} E.T.A di tanggal ${fmtDateID(v.eta_date, null)}`)
        .join("; ")
    : `Seluruh kapal ${lineGroup} tiba pada bulan ${monthLabel} ${opts.year}`;

  const autoNotes4 =
    opts.notesSlide4?.trim() ||
    `Catatan :\n\n1. Total realisasi kapal ${lineGroup} bulan ini sebanyak ${lineVessels.length} kunjungan (${lineEtaInMonth} E.T.A di bulan ${monthLabel});\n2. ${prevLinesText}.`;

  s4.addShape(pptx.ShapeType.roundRect, {
    x: 8.2,
    y: 3.55,
    w: 4.9,
    h: 2.25,
    rectRadius: 0.3,
    fill: { color: C.bluePill },
  });
  s4.addText(autoNotes4, {
    x: 8.45,
    y: 3.75,
    w: 4.45,
    h: 1.9,
    fontSize: 13.5,
    bold: true,
    color: C.white,
    valign: "middle",
  });

  // =========================================================================
  // SLIDE 5: PUNCTUALITY [SHIPPING LINE]
  // =========================================================================
  const s5 = pptx.addSlide();
  addSlideFrame(pptx, s5, `PUNCTUALITY ${lineGroup}`, `${monthUp} ${opts.year}`, opts);

  const s5Rows: PptxGenJS.TableRow[] = [
    [
      { text: "VESSEL", options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "center" } },
      { text: "E.T.A", options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "center" } },
      { text: "A.T.A", options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "center" } },
      { text: "INFORMATION", options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "center" } },
    ],
    ...lineVessels.map((v) => [
      { text: `${v.vessel_name}. ${v.voyage}`, options: { bold: true, color: "0F172A", fill: { color: C.white } } },
      { text: fmtDateID(v.eta_date, v.eta_time), options: { bold: true, color: "0F172A", fill: { color: C.white }, align: "center" as const } },
      { text: fmtDateID(v.ata_date, v.ata_time), options: { bold: true, color: "0F172A", fill: { color: C.white }, align: "center" as const } },
      { text: v.status_sandar, options: { bold: true, color: v.status_sandar.includes("DELAY") ? C.redAlert : "0F172A", fill: { color: C.white }, align: "center" as const } },
    ]),
  ];
  s5.addTable(s5Rows, {
    x: 0.25,
    y: 2.05,
    w: 8.5,
    colW: [2.85, 1.85, 1.85, 1.95],
    rowH: Math.min(0.42, 3.0 / Math.max(2, s5Rows.length)),
    fontSize: 10.5,
    border: { type: "solid", pt: 1, color: C.bluePill },
  });

  const lcCnt = selectedLine?.sandar_counts["LEBIH CEPAT"] || 0;
  const osCnt = selectedLine?.sandar_counts["ON SCHEDULE"] || 0;
  const dlCnt = selectedLine?.sandar_counts["DELAY ETA"] || 0;

  s5.addShape(pptx.ShapeType.rect, {
    x: 9.0,
    y: 2.35,
    w: 3.95,
    h: 2.6,
    fill: { color: "0B0C0E" },
    line: { color: C.bluePill, pt: 2.2 },
  });
  const s5Cats = ["LEBIH CEPAT", "ON SCHEDULE", "DELAY ETA"];
  s5.addChart(
    pptx.ChartType.bar,
    [
      { name: "LEBIH CEPAT", labels: s5Cats, values: [lcCnt, 0, 0] },
      { name: "ON SCHEDULE", labels: s5Cats, values: [0, osCnt, 0] },
      { name: "DELAY ETA", labels: s5Cats, values: [0, 0, dlCnt] },
    ],
    {
      x: 9.08,
      y: 2.42,
      w: 3.8,
      h: 2.35,
      barDir: "col",
      barGrouping: "stacked",
      showTitle: true,
      title: "KETEPATAN JADWAL SANDAR KAPAL",
      titleColor: C.white,
      titleFontSize: 10,
      chartColors: ["38BDF8", "16E028", "FF0000"],
      showValue: true,
      dataLabelColor: C.white,
      catAxisLabelColor: C.white,
      catAxisLabelFontSize: 8.5,
      valAxisHidden: true,
      showLegend: false,
      plotArea: { fill: { color: "0B0C0E" } },
    }
  );
  s5.addShape(pptx.ShapeType.rect, {
    x: 9.0,
    y: 4.82,
    w: 3.95,
    h: 0.13,
    fill: { color: C.bluePill },
    line: { color: C.bluePill },
  });

  const delayedList = lineVessels.filter((v) => v.status_sandar.includes("DELAY"));
  const autoNotes5 =
    opts.notesSlide5?.trim() ||
    `Catatan :\n${
      delayedList.length
        ? delayedList.map((v, i) => `${i + 1}. ${v.vessel_name}. ${v.voyage} ${v.status_sandar};`).join("\n") + "\n"
        : ""
    }${delayedList.length + 1}. ${osCnt} Kapal ${lineGroup} On Schedule${lcCnt ? ` & ${lcCnt} Lebih Cepat` : ""}.`;

  s5.addShape(pptx.ShapeType.roundRect, {
    x: 0.25,
    y: 5.55,
    w: 8.5,
    h: 1.5,
    rectRadius: 0.3,
    fill: { color: C.bluePill },
  });
  s5.addText(autoNotes5, {
    x: 0.5,
    y: 5.7,
    w: 8.0,
    h: 1.25,
    fontSize: 12.5,
    bold: true,
    color: C.white,
    valign: "top",
  });

  // =========================================================================
  // SLIDE 6: TRAFFIC & MARKET SHARE
  // =========================================================================
  const s6 = pptx.addSlide();
  addSlideFrame(pptx, s6, "TRAFFIC & MARKET SHARE", `${monthUp} ${opts.year}`, opts);

  const lineDisc = selectedLine?.totals.disc_total || 0;
  const lineLoad = selectedLine?.totals.load_total || 0;
  const lineGrand = selectedLine?.totals.grand_total || 0;
  const iktDisc = report.summary_totals.disc_total;
  const iktLoad = report.summary_totals.load_total;
  const iktGrand = report.summary_totals.grand_total;
  const sharePct = iktGrand > 0 ? Math.round((lineGrand / iktGrand) * 100) : 0;

  const s6Rows: PptxGenJS.TableRow[] = [
    [
      { text: "VESSEL", options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "center" } },
      { text: "DISCHARGE", options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "center" } },
      { text: "LOADING", options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "center" } },
      { text: "TOTAL", options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "center" } },
    ],
    ...lineVessels.map((v) => [
      { text: `${v.vessel_name}. ${v.voyage}`, options: { bold: true, color: "0F172A", fill: { color: C.white } } },
      { text: v.kpi.act_disc_total ? fmtInt(v.kpi.act_disc_total) : "-", options: { bold: true, color: "0F172A", fill: { color: C.white }, align: "right" as const } },
      { text: v.kpi.act_load_total ? fmtInt(v.kpi.act_load_total) : "-", options: { bold: true, color: "0F172A", fill: { color: C.white }, align: "right" as const } },
      { text: fmtInt(v.kpi.act_grand_total), options: { bold: true, color: "0F172A", fill: { color: C.white }, align: "right" as const } },
    ]),
    [
      { text: `TOTAL ${lineGroup}`, options: { bold: true, color: C.white, fill: { color: C.bluePill } } },
      { text: fmtInt(lineDisc), options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "right" } },
      { text: fmtInt(lineLoad), options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "right" } },
      { text: fmtInt(lineGrand), options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "right" } },
    ],
    [
      { text: "TRAFFIC IKT", options: { bold: true, color: C.white, fill: { color: C.blueDark } } },
      { text: fmtInt(iktDisc), options: { bold: true, color: C.white, fill: { color: C.blueDark }, align: "right" } },
      { text: fmtInt(iktLoad), options: { bold: true, color: C.white, fill: { color: C.blueDark }, align: "right" } },
      { text: fmtInt(iktGrand), options: { bold: true, color: C.white, fill: { color: C.blueDark }, align: "right" } },
    ],
  ];
  s6.addTable(s6Rows, {
    x: 0.35,
    y: 1.75,
    w: 8.65,
    colW: [3.25, 1.8, 1.8, 1.8],
    rowH: Math.min(0.36, 3.6 / Math.max(3, s6Rows.length)),
    fontSize: 10.5,
    border: { type: "solid", pt: 1, color: C.bluePill },
  });

  // Doughnut Market Share Chart + Red/Green Legend Pills (matching PDF Slide 6)
  s6.addChart(
    pptx.ChartType.doughnut,
    [
      {
        name: "Market Share",
        labels: [lineGroup, "OTHERS"],
        values: [lineGrand, Math.max(0, iktGrand - lineGrand)],
      },
    ],
    {
      x: 9.3,
      y: 1.85,
      w: 3.6,
      h: 3.05,
      holeSize: 48,
      chartColors: [C.greenHi, "EF0E1E"],
      showPercent: true,
      dataLabelColor: C.white,
      dataLabelFontSize: 12,
      showLegend: false,
    }
  );
  s6.addShape(pptx.ShapeType.roundRect, {
    x: 9.45,
    y: 5.0,
    w: 1.55,
    h: 0.36,
    rectRadius: 0.08,
    fill: { color: "EF0E1E" },
    line: { color: "EF0E1E" },
  });
  s6.addText("OTHERS", {
    x: 9.45,
    y: 5.0,
    w: 1.55,
    h: 0.36,
    fontSize: 10.5,
    bold: true,
    color: C.white,
    align: "center",
    valign: "middle",
  });
  s6.addShape(pptx.ShapeType.roundRect, {
    x: 11.15,
    y: 5.0,
    w: 1.65,
    h: 0.36,
    rectRadius: 0.08,
    fill: { color: C.greenHi },
    line: { color: C.greenHi },
  });
  s6.addText(lineGroup, {
    x: 11.15,
    y: 5.0,
    w: 1.65,
    h: 0.36,
    fontSize: 10.5,
    bold: true,
    color: "0F172A",
    align: "center",
    valign: "middle",
  });

  const noteLines6 = [`1. Produksi di Bulan ${monthLabel} ${opts.year} mencapai ${sharePct}% dibandingkan Pelayaran lainnya;`];
  if (opts.prevYearTotal && opts.prevYearTotal > 0) {
    const diff = Math.round(((lineGrand - opts.prevYearTotal) / opts.prevYearTotal) * 100);
    noteLines6.push(
      `2. Produksi di Bulan ${monthLabel} ${opts.year} ${diff >= 0 ? "naik" : "turun"} ${Math.abs(diff)}% dibandingkan ${opts.prevYearLabel || `${monthLabel} ${opts.year - 1}`} (${fmtInt(opts.prevYearTotal)});`
    );
  }
  if (opts.prevMonthTotal && opts.prevMonthTotal > 0) {
    const diff = Math.round(((lineGrand - opts.prevMonthTotal) / opts.prevMonthTotal) * 100);
    noteLines6.push(
      `${noteLines6.length + 1}. Produksi di Bulan ${monthLabel} ${opts.year} ${diff >= 0 ? "naik" : "turun"} ${Math.abs(diff)}% dibandingkan ${opts.prevMonthLabel || `${prevMonthName} ${opts.year}`} (${fmtInt(opts.prevMonthTotal)}).`
    );
  }
  const autoNotes6 = opts.notesSlide6?.trim() || noteLines6.join("\n");

  s6.addShape(pptx.ShapeType.roundRect, {
    x: 0.35,
    y: 5.75,
    w: 8.65,
    h: 1.25,
    rectRadius: 0.3,
    fill: { color: C.bluePill },
  });
  s6.addText(autoNotes6, {
    x: 0.6,
    y: 5.88,
    w: 8.2,
    h: 1.0,
    fontSize: 12.5,
    bold: true,
    color: C.white,
    valign: "middle",
  });

  // =========================================================================
  // SLIDE 7: USH & ET/BT
  // =========================================================================
  const s7 = pptx.addSlide();
  addSlideFrame(pptx, s7, "USH & ET/BT", `${monthUp} ${opts.year}`, opts);

  const s7Rows: PptxGenJS.TableRow[] = [
    [
      { text: "VESSEL", options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "center" } },
      { text: "USH", options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "center" } },
      { text: "ET/BT", options: { bold: true, color: C.white, fill: { color: C.bluePill }, align: "center" } },
    ],
    ...lineVessels.map((v) => [
      { text: `${v.vessel_name}. ${v.voyage}`, options: { bold: true, color: "0F172A", fill: { color: C.white } } },
      { text: String(Math.round(v.kpi.ush)), options: { bold: true, color: v.kpi.ush < ushKsop ? C.redAlert : "0F172A", fill: { color: C.white }, align: "center" as const } },
      { text: `${Math.round(v.kpi.et_bt_ratio * 100)}%`, options: { bold: true, color: "0F172A", fill: { color: C.white }, align: "center" as const } },
    ]),
  ];
  s7.addTable(s7Rows, {
    x: 0.35,
    y: 1.75,
    w: 5.15,
    colW: [3.05, 1.05, 1.05],
    rowH: Math.min(0.4, 3.0 / Math.max(2, s7Rows.length)),
    fontSize: 11,
    border: { type: "solid", pt: 1, color: C.bluePill },
  });

  // Auto-detect MAFFI notes (matching PDF Slide 7!)
  const maffiVessels = lineVessels.filter((v) => v.kpi.tot_maffi > 0 && v.kpi.ush < 170);
  const autoNotes7 =
    opts.notesSlide7?.trim() ||
    `Catatan :\n${
      maffiVessels.length
        ? maffiVessels
            .map(
              (v, i) =>
                `${i + 1}. ${v.vessel_name}. ${v.voyage} USH ${Math.round(v.kpi.ush)} karena terdapat muatan/bongkaran MAFFI sebanyak ${v.kpi.tot_maffi} unit;`
            )
            .join("\n")
        : `1. Rata-rata USH ${lineGroup} bulan ${monthLabel} ${opts.year} sebesar ${Math.round(selectedLine?.averages.avg_ush || 0)} unit/jam (Target KSOP ${ushKsop});\n2. Rata-rata ET/BT sebesar ${Math.round((selectedLine?.averages.avg_et_bt || 0) * 100)}%.`
    }`;

  s7.addShape(pptx.ShapeType.roundRect, {
    x: 0.35,
    y: 5.35,
    w: 5.15,
    h: 1.65,
    rectRadius: 0.3,
    fill: { color: C.bluePill },
  });
  s7.addText(autoNotes7, {
    x: 0.55,
    y: 5.5,
    w: 4.75,
    h: 1.35,
    fontSize: 12,
    bold: true,
    color: C.white,
    valign: "top",
  });

  // Dual stacked line charts (USH + ET/BT) on dark panel
  s7.addShape(pptx.ShapeType.rect, {
    x: 7.05,
    y: 1.75,
    w: 5.55,
    h: 5.3,
    fill: { color: C.darkChart },
  });
  if (lineVessels.length > 0) {
    const vLabels = lineVessels.map((v) => v.vessel_name.replace(/^MV\.\s*/i, ""));
    s7.addChart(
      pptx.ChartType.line,
      [
        { name: "USH", labels: vLabels, values: lineVessels.map((v) => Math.round(v.kpi.ush)) },
        { name: "KSOP", labels: vLabels, values: lineVessels.map(() => ushKsop) },
      ],
      {
        x: 7.12,
        y: 1.82,
        w: 5.4,
        h: 2.55,
        showTitle: true,
        title: "U/S/H",
        titleColor: C.white,
        titleFontSize: 11,
        chartColors: [C.greenHi, "FF0000"],
        catAxisLabelColor: C.white,
        catAxisLabelFontSize: 7.5,
        valAxisLabelColor: C.white,
        valAxisLabelFontSize: 8,
        legendPos: "r",
        legendColor: C.white,
        legendFontSize: 8,
        lineDataSymbol: "circle",
        lineDataSymbolSize: 6,
        lineSize: 2.5,
        plotArea: { fill: { color: C.darkChart } },
      }
    );
    s7.addChart(
      pptx.ChartType.line,
      [
        { name: "ET/BT", labels: vLabels, values: lineVessels.map((v) => Math.round(v.kpi.et_bt_ratio * 100)) },
        { name: "KSOP", labels: vLabels, values: lineVessels.map(() => etBtKsop) },
      ],
      {
        x: 7.12,
        y: 4.45,
        w: 5.4,
        h: 2.55,
        showTitle: true,
        title: "ET/BT (%)",
        titleColor: C.white,
        titleFontSize: 11,
        chartColors: ["FACC15", "FF0000"],
        catAxisLabelColor: C.white,
        catAxisLabelFontSize: 7.5,
        valAxisLabelColor: C.white,
        valAxisLabelFontSize: 8,
        legendPos: "r",
        legendColor: C.white,
        legendFontSize: 8,
        lineDataSymbol: "circle",
        lineDataSymbolSize: 6,
        lineSize: 2.5,
        plotArea: { fill: { color: C.darkChart } },
      }
    );
  }

  // =========================================================================
  // SLIDE 8: YOR REALIZATION & PREDICTION
  // =========================================================================
  const s8 = pptx.addSlide();
  addSlideFrame(pptx, s8, "YOR", "REALIZATION & PREDICTION", opts);

  const yorReal =
    opts.yorRealization && opts.yorRealization.length > 0
      ? opts.yorRealization
      : [46,43,36,27,25,31,38,57,66,66,69,68,66,49,34,51,64,63,63,72,82,70,71,73,80,88,75,69,75,67];
  const yorPred =
    opts.yorPrediction && opts.yorPrediction.length > 0
      ? opts.yorPrediction
      : [57,60,72,84,82,81,84,71,69,74,73,57,55,58,68,69,81,92,102,103,99,98,63,64,30,31,32,33,31,24,19];
  const nextMonthLabel =
    opts.yorPredMonthLabel ||
    `${MONTH_NAMES_ID[opts.month % 12].toUpperCase()} ${opts.month === 12 ? opts.year + 1 : opts.year}`;

  // Top yellow box: YOR Realization
  s8.addShape(pptx.ShapeType.rect, {
    x: 0.35,
    y: 1.45,
    w: 11.0,
    h: 2.85,
    fill: { color: C.yorYellow },
    line: { color: C.bluePill, pt: 3 },
  });
  s8.addChart(
    pptx.ChartType.line,
    [
      { name: "KSOP", labels: yorReal.map((_, i) => String(i + 1)), values: yorReal.map(() => yorKsop) },
      { name: monthUp, labels: yorReal.map((_, i) => String(i + 1)), values: yorReal },
    ],
    {
      x: 0.45,
      y: 1.52,
      w: 10.8,
      h: 2.7,
      showTitle: true,
      title: `YOR REALIZATION ${monthUp} ${opts.year}`,
      titleColor: "1E293B",
      titleFontSize: 13,
      chartColors: ["DC2626", "0284C7"],
      catAxisLabelColor: "1E293B",
      catAxisLabelFontSize: 8.5,
      valAxisLabelColor: "1E293B",
      legendPos: "b",
      legendFontSize: 9,
      lineDataSymbol: "circle",
      lineDataSymbolSize: 5,
      lineSize: 2.2,
      plotArea: { fill: { color: C.yorYellow } },
    }
  );

  // Bottom orange box: YOR Prediction
  s8.addShape(pptx.ShapeType.rect, {
    x: 0.35,
    y: 4.35,
    w: 11.0,
    h: 2.9,
    fill: { color: C.yorOrange },
    line: { color: C.bluePill, pt: 3 },
  });
  s8.addChart(
    pptx.ChartType.line,
    [
      { name: "KSOP", labels: yorPred.map((_, i) => String(i + 1)), values: yorPred.map(() => yorKsop) },
      { name: nextMonthLabel, labels: yorPred.map((_, i) => String(i + 1)), values: yorPred },
    ],
    {
      x: 0.45,
      y: 4.42,
      w: 10.8,
      h: 2.75,
      showTitle: true,
      title: `YOR PREDICTION ${nextMonthLabel}`,
      titleColor: "1E293B",
      titleFontSize: 13,
      chartColors: ["DC2626", "0284C7"],
      catAxisLabelColor: "1E293B",
      catAxisLabelFontSize: 8.5,
      valAxisLabelColor: "1E293B",
      legendPos: "b",
      legendFontSize: 9,
      lineDataSymbol: "circle",
      lineDataSymbolSize: 5,
      lineSize: 2.2,
      plotArea: { fill: { color: C.yorOrange } },
    }
  );

  // Right callout boxes + blue horizontal connector bar
  s8.addShape(pptx.ShapeType.rect, {
    x: 11.65,
    y: 1.45,
    w: 1.4,
    h: 1.2,
    fill: { color: C.yorYellow },
    line: { color: C.bluePill, pt: 2.5 },
  });
  s8.addText(`Planning =\n${fmtInt(opts.yorRealPlan ?? 38328)}\nRealisasi =\n${fmtInt(opts.yorRealActual ?? 35144)}`, {
    x: 11.68,
    y: 1.48,
    w: 1.34,
    h: 1.14,
    fontSize: 10.5,
    italic: true,
    bold: true,
    color: "0F172A",
    align: "center",
    valign: "middle",
  });

  s8.addShape(pptx.ShapeType.rect, {
    x: 11.35,
    y: 4.28,
    w: 0.3,
    h: 0.06,
    fill: { color: C.bluePill },
    line: { color: C.bluePill },
  });
  s8.addShape(pptx.ShapeType.roundRect, {
    x: 11.65,
    y: 3.7,
    w: 1.4,
    h: 1.2,
    rectRadius: 0.1,
    fill: { color: C.bluePill },
  });
  s8.addText(`STANDAR KSOP\n${yorKsop}%`, {
    x: 11.68,
    y: 3.75,
    w: 1.34,
    h: 1.1,
    fontSize: 11,
    bold: true,
    color: C.white,
    align: "center",
    valign: "middle",
  });

  s8.addShape(pptx.ShapeType.rect, {
    x: 11.65,
    y: 6.05,
    w: 1.4,
    h: 1.15,
    fill: { color: C.yorOrange },
    line: { color: C.bluePill, pt: 2.5 },
  });
  s8.addText(`Planning =\n${fmtInt(opts.yorPredPlan ?? 34641)}`, {
    x: 11.68,
    y: 6.1,
    w: 1.34,
    h: 1.05,
    fontSize: 11,
    italic: true,
    bold: true,
    color: "0F172A",
    align: "center",
    valign: "middle",
  });

  // =========================================================================
  // SLIDES 9 .. (8+N): DYNAMIC MULTI-SLIDE INFORMATION & TINDAK LANJUT
  // =========================================================================
  const resolvedInfoSlides =
    opts.infoSlides && opts.infoSlides.length > 0
      ? opts.infoSlides
      : [
          {
            title: "INFORMATION",
            subtitle: "",
            followUp:
              opts.followUpText?.trim() ||
              "Telah dilakukan kegiatan Yokoten kepada Personil Operasi (Driver) Group A, selanjutnya akan dilakukan untuk Group B & C",
            photos: opts.infoPhotos || [],
          },
        ];

  const slots = [
    { x: 0.4, y: 1.55, w: 4.55, h: 3.1 },
    { x: 5.2, y: 1.55, w: 3.75, h: 3.1 },
    { x: 9.2, y: 1.55, w: 3.75, h: 3.1 },
  ];

  resolvedInfoSlides.forEach((isl, sIdx) => {
    const sInfo = pptx.addSlide();
    const titleStr =
      isl.title?.trim() ||
      (resolvedInfoSlides.length > 1
        ? `INFORMATION (${sIdx + 1}/${resolvedInfoSlides.length})`
        : "INFORMATION");
    addSlideFrame(pptx, sInfo, titleStr, isl.subtitle?.trim() || "", opts);

    const photos = isl.photos || [];
    const notes = isl.photoNotes || [];
    slots.forEach((slot, idx) => {
      if (photos[idx]) {
        sInfo.addImage({ data: photos[idx], ...slot, sizing: { type: "contain", w: slot.w, h: slot.h } });
      } else {
        sInfo.addShape(pptx.ShapeType.rect, {
          ...slot,
          fill: { color: "E2E8F0" },
          line: { color: "94A3B8", pt: 1, dashType: "dash" },
        });
        sInfo.addText(`Foto Dokumentasi ${idx + 1}\n(Unggah di menu Studio PPT)`, {
          ...slot,
          fontSize: 11,
          color: "475569",
          align: "center",
          valign: "middle",
        });
      }

      // Per-photo note box directly underneath each photo
      const noteText =
        idx === 0
          ? notes[0]?.trim() || isl.followUp?.trim() || "-"
          : notes[idx]?.trim() || "";

      if (idx === 0 || noteText) {
        const boxH = idx === 0 ? 2.2 : 1.75;
        sInfo.addShape(pptx.ShapeType.roundRect, {
          x: slot.x,
          y: 4.82,
          w: slot.w,
          h: boxH,
          rectRadius: 0.25,
          fill: { color: C.bluePill },
        });
        const labelPrefix = idx === 0 ? "Tindak Lanjut :\n\n" : `Catatan Foto ${idx + 1} :\n`;
        sInfo.addText(`${labelPrefix}${noteText}`, {
          x: slot.x + 0.18,
          y: 4.94,
          w: slot.w - 0.36,
          h: boxH - 0.24,
          fontSize: idx === 0 ? 12 : 11,
          bold: true,
          color: C.white,
          align: "center",
          valign: "middle",
        });
      }
    });
  });

  // =========================================================================
  // SLIDE 10: THANK YOU
  // =========================================================================
  const s10 = pptx.addSlide();
  addSlideFrame(pptx, s10, "", "", opts);
  s10.addShape(pptx.ShapeType.ellipse, {
    x: 1.85,
    y: 0.72,
    w: 1.0,
    h: 1.0,
    fill: { color: C.closingDotHex },
    line: { color: C.closingDotHex },
  });
  s10.addShape(pptx.ShapeType.roundRect, {
    x: 0.55,
    y: 2.0,
    w: 2.4,
    h: 3.15,
    rectRadius: 0.25,
    fill: { color: C.closingPanelHex, transparency: 15 },
    line: { color: C.closingPanelHex, transparency: 100 },
  });
  s10.addShape(pptx.ShapeType.ellipse, {
    x: 0.58,
    y: 5.38,
    w: 0.8,
    h: 0.8,
    fill: { color: C.white },
    line: { color: C.white },
  });
  s10.addText(opts.closingText?.trim() || "THANK YOU...", {
    x: 1.85,
    y: 2.65,
    w: 6.5,
    h: 1.2,
    fontSize: 52,
    bold: true,
    color: C.titleColor,
    outline: C.isDark ? undefined : { size: 0.8, color: C.white },
    fontFace: "Calibri",
  });

  if (opts.qrImageData) {
    s10.addImage({
      data: opts.qrImageData,
      x: 8.8,
      y: 1.9,
      w: 2.3,
      h: 2.3,
      sizing: { type: "contain", w: 2.3, h: 2.3 },
    });
  } else {
    s10.addShape(pptx.ShapeType.rect, {
      x: 8.85,
      y: 1.95,
      w: 2.2,
      h: 2.2,
      fill: { color: C.white },
      line: { color: C.blueDark, pt: 1.5 },
    });
    s10.addText("QR CODE\n(Unggah di menu\nGenerator PPT)", {
      x: 8.85,
      y: 1.95,
      w: 2.2,
      h: 2.2,
      fontSize: 11,
      bold: true,
      color: C.blueDark,
      align: "center",
      valign: "middle",
    });
  }

  const raw = (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
  const safeLine = lineGroup.replace(/\s+/g, "_");
  const safeTheme = (opts.themeId || "ocean").toUpperCase();
  const filename = `SHIPPING_LINE_PERFORMANCE_${monthUp}_${opts.year}_-_${safeLine}_${safeTheme}.pptx`;
  return { buffer: raw, filename };
}

export { MAJOR_LINE_GROUPS };
