"use client";

import React from "react";
import type { MonthlyReportPayload } from "@/lib/reports";
import type { VesselCallWithKPI } from "@/lib/types";

const LINE_COLORS = [
  "#EAB308", // ECL
  "#EF4444", // GLOVIS
  "#F97316", // K LINE
  "#22C55E", // MOL
  "#38BDF8", // NYK LINE
  "#06B6D4", // WWO
  "#A855F7", // OTHERS
];

const VESSEL_COLORS = [
  "#EF4444",
  "#EAB308",
  "#22C55E",
  "#F97316",
  "#EC4899",
  "#06B6D4",
  "#FDE047",
  "#38BDF8",
  "#A855F7",
  "#FB7185",
];

// =============================================================================
// SLIDE 2: VESSEL ACTIVITY VERTICAL BAR CHART + BOTTOM DATA TABLE
// =============================================================================
export function Slide2VesselActivityChart({
  pelayaran,
  selectedLine,
  hiHex,
}: {
  pelayaran: MonthlyReportPayload["pelayaran"];
  selectedLine: string;
  hiHex: string;
}) {
  const maxVal = Math.max(1, ...pelayaran.map((p) => p.totals.count));
  const yMax = Math.max(8, Math.ceil((maxVal + 1) / 2) * 2);
  const w = 440;
  const h = 195;
  const padL = 34;
  const padR = 12;
  const padT = 28;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const n = Math.max(1, pelayaran.length);
  const slotW = plotW / n;
  const barW = Math.min(28, slotW * 0.56);

  return (
    <div
      style={{
        background: "#26282E",
        border: "1px solid #475569",
        borderRadius: 6,
        padding: "8px 8px 6px",
        color: "#FFFFFF",
        boxShadow: "0 4px 12px rgba(0,0,0,0.22)",
      }}
    >
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto", display: "block" }}>
        <text
          x={w / 2}
          y={16}
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="12"
          fontWeight="800"
          letterSpacing="0.5"
        >
          VESSEL ACTIVITY
        </text>

        {/* Horizontal gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + plotH * (1 - t);
          const v = Math.round(yMax * t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
              <text x={padL - 6} y={y + 3} textAnchor="end" fill="#CBD5E1" fontSize="9">
                {v}
              </text>
            </g>
          );
        })}

        {/* Bars */}
        {pelayaran.map((p, i) => {
          const cnt = p.totals.count;
          const bh = (cnt / yMax) * plotH;
          const cx = padL + i * slotW + slotW / 2;
          const x = cx - barW / 2;
          const y = padT + plotH - bh;
          const isSel = p.group.toUpperCase() === selectedLine.toUpperCase();
          return (
            <g key={p.group}>
              {cnt > 0 && (
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={Math.max(2, bh)}
                  rx={2}
                  fill={isSel ? hiHex : "#F7E314"}
                />
              )}
              {cnt > 0 && (
                <text
                  x={cx}
                  y={Math.max(padT + 10, y - 4)}
                  textAnchor="middle"
                  fill={isSel ? hiHex : "#FFFFFF"}
                  fontSize="10"
                  fontWeight="800"
                >
                  {cnt}
                </text>
              )}
              <text
                x={cx}
                y={padT + plotH + 13}
                textAnchor="middle"
                fill={isSel ? hiHex : "#E2E8F0"}
                fontSize="8"
                fontWeight="700"
              >
                {p.group.replace(" LINE", "")}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Aligned bottom VESSEL CALLS data row (matching PDF Slide 2) */}
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: 9,
          marginTop: 2,
          tableLayout: "fixed",
        }}
      >
        <tbody>
          <tr>
            <td
              style={{
                width: "24%",
                border: "1px solid #475569",
                padding: "3px 4px",
                fontWeight: 800,
                color: "#FDE047",
                background: "#1E2026",
                whiteSpace: "nowrap",
              }}
            >
              VESSEL CALLS
            </td>
            {pelayaran.map((p) => {
              const isSel = p.group.toUpperCase() === selectedLine.toUpperCase();
              return (
                <td
                  key={p.group}
                  style={{
                    border: "1px solid #475569",
                    padding: "3px 2px",
                    textAlign: "center",
                    fontWeight: 800,
                    color: isSel ? "#0F172A" : "#FFFFFF",
                    background: isSel ? hiHex : "#1E2026",
                  }}
                >
                  {p.totals.count > 0 ? p.totals.count : "-"}
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

// =============================================================================
// SLIDE 3: TREND OF E.T.A (ALL LINES) — DAILY STACKED BAR + MATRIX TABLE
// =============================================================================
export function Slide3EtaAllChart({
  report,
}: {
  report: MonthlyReportPayload;
}) {
  const days = report.days_in_month || 30;
  const maxDay = Math.max(2, ...report.daily_totals);
  const w = 480;
  const h = 158;
  const padL = 22;
  const padR = 8;
  const padT = 24;
  const padB = 18;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const colW = plotW / days;
  const barW = Math.max(5, colW * 0.68);

  return (
    <div
      style={{
        background: "#26282E",
        border: "1px solid #475569",
        borderRadius: 6,
        padding: "7px 7px 6px",
        color: "#FFFFFF",
        boxShadow: "0 4px 12px rgba(0,0,0,0.22)",
        minWidth: 0,
      }}
    >
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto", display: "block" }}>
        <text x={w / 2} y={14} textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="800" letterSpacing="0.5">
          ESTIMATE TIME ARRIVAL
        </text>
        {Array.from({ length: maxDay + 1 }, (_, v) => {
          const y = padT + plotH * (1 - v / maxDay);
          return (
            <g key={v}>
              <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="rgba(255,255,255,0.13)" strokeWidth="0.9" />
              <text x={padL - 4} y={y + 3} textAnchor="end" fill="#CBD5E1" fontSize="8">
                {v}
              </text>
            </g>
          );
        })}

        {Array.from({ length: days }, (_, dIdx) => {
          const cx = padL + dIdx * colW + colW / 2;
          const x = cx - barW / 2;
          let cum = 0;
          return (
            <g key={dIdx}>
              {report.pelayaran.map((p, pIdx) => {
                const val = p.daily_eta[dIdx] || 0;
                if (!val) return null;
                const yBottom = padT + plotH * (1 - cum / maxDay);
                cum += val;
                const yTop = padT + plotH * (1 - cum / maxDay);
                return (
                  <rect
                    key={p.group}
                    x={x}
                    y={yTop}
                    width={barW}
                    height={Math.max(2, yBottom - yTop - 0.6)}
                    fill={LINE_COLORS[pIdx % LINE_COLORS.length]}
                  />
                );
              })}
              <text x={cx} y={padT + plotH + 11} textAnchor="middle" fill="#CBD5E1" fontSize="7.2" fontWeight="700">
                {dIdx + 1}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Aligned Daily Matrix Table (matching PDF Slide 3) */}
      <div style={{ overflowX: "auto", marginTop: 2 }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 7,
            tableLayout: "fixed",
          }}
        >
          <tbody>
            {[...report.pelayaran].reverse().map((p, rIdx) => {
              const origIdx = report.pelayaran.length - 1 - rIdx;
              const col = LINE_COLORS[origIdx % LINE_COLORS.length];
              return (
                <tr key={p.group}>
                  <td
                    style={{
                      width: 56,
                      border: "1px solid #3f4451",
                      padding: "1px 3px",
                      fontWeight: 700,
                      color: "#E2E8F0",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    <span
                      style={{
                        display: "inline-block",
                        width: 6,
                        height: 6,
                        background: col,
                        marginRight: 3,
                        verticalAlign: "middle",
                      }}
                    />
                    {p.group.replace(" LINE", "")}
                  </td>
                  {Array.from({ length: days }, (_, dIdx) => {
                    const v = p.daily_eta[dIdx] || 0;
                    return (
                      <td
                        key={dIdx}
                        style={{
                          border: "1px solid #3f4451",
                          textAlign: "center",
                          padding: "1px 0",
                          fontWeight: v ? 800 : 400,
                          color: v ? "#FFFFFF" : "#64748B",
                          background: v ? "rgba(255,255,255,0.1)" : "transparent",
                        }}
                      >
                        {v || ""}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// =============================================================================
// SLIDE 4: E.T.A [SELECTED LINE] — PER-VESSEL DAILY STACKED BAR + MATRIX
// =============================================================================
export function Slide4EtaLineChart({
  vessels,
  year,
  month,
  daysInMonth,
}: {
  vessels: VesselCallWithKPI[];
  year: number;
  month: number;
  daysInMonth: number;
}) {
  const days = daysInMonth || 30;
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;

  const series = vessels.map((v, idx) => {
    const arr = new Array<number>(days).fill(0);
    const ref = v.eta_date || "";
    if (ref.startsWith(prefix)) {
      const day = Number(ref.slice(8, 10));
      if (day >= 1 && day <= days) arr[day - 1] = 1;
    }
    return {
      label: `${v.vessel_name.replace(/^MV\.\s*/i, "")} ${v.voyage}`,
      color: VESSEL_COLORS[idx % VESSEL_COLORS.length],
      arr,
    };
  });

  const dayTotals = Array.from({ length: days }, (_, d) =>
    series.reduce((sum, s) => sum + s.arr[d], 0)
  );
  const maxDay = Math.max(1, ...dayTotals);
  const w = 540;
  const h = 152;
  const padL = 22;
  const padR = 8;
  const padT = 24;
  const padB = 18;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const colW = plotW / days;
  const barW = Math.max(6, colW * 0.65);

  return (
    <div
      style={{
        background: "#26282E",
        border: "1px solid #475569",
        borderRadius: 6,
        padding: "7px 8px 6px",
        color: "#FFFFFF",
        boxShadow: "0 4px 12px rgba(0,0,0,0.22)",
        minWidth: 0,
      }}
    >
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto", display: "block" }}>
        <text x={w / 2} y={14} textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="800" letterSpacing="0.5">
          ESTIMATE TIME ARRIVAL
        </text>
        {[0, 0.5, 1].map((t) => {
          const y = padT + plotH * (1 - t);
          return (
            <line
              key={t}
              x1={padL}
              y1={y}
              x2={w - padR}
              y2={y}
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="0.9"
            />
          );
        })}

        {Array.from({ length: days }, (_, dIdx) => {
          const cx = padL + dIdx * colW + colW / 2;
          const x = cx - barW / 2;
          let cum = 0;
          return (
            <g key={dIdx}>
              {series.map((s) => {
                const val = s.arr[dIdx];
                if (!val) return null;
                const yBottom = padT + plotH * (1 - cum / maxDay);
                cum += val;
                const yTop = padT + plotH * (1 - cum / maxDay);
                return (
                  <rect
                    key={s.label}
                    x={x}
                    y={yTop}
                    width={barW}
                    height={Math.max(4, yBottom - yTop - 0.5)}
                    fill={s.color}
                    rx={1}
                  />
                );
              })}
              <text x={cx} y={padT + plotH + 11} textAnchor="middle" fill="#CBD5E1" fontSize="7.4" fontWeight="700">
                {dIdx + 1}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Vessel-by-Day Matrix Table (matching PDF Slide 4) */}
      <div style={{ overflowX: "auto", marginTop: 2 }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 7.2,
            tableLayout: "fixed",
          }}
        >
          <tbody>
            {series.map((s) => (
              <tr key={s.label}>
                <td
                  style={{
                    width: 105,
                    border: "1px solid #3f4451",
                    padding: "1.5px 4px",
                    fontWeight: 700,
                    color: "#E2E8F0",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  <span
                    style={{
                      display: "inline-block",
                      width: 6,
                      height: 6,
                      background: s.color,
                      marginRight: 4,
                      verticalAlign: "middle",
                    }}
                  />
                  {s.label}
                </td>
                {s.arr.map((v, dIdx) => (
                  <td
                    key={dIdx}
                    style={{
                      border: "1px solid #3f4451",
                      textAlign: "center",
                      padding: "1px 0",
                      fontWeight: v ? 800 : 400,
                      color: v ? "#FFFFFF" : "#64748B",
                      background: v ? "rgba(255,255,255,0.12)" : "transparent",
                    }}
                  >
                    {v || ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// =============================================================================
// SLIDE 5: PUNCTUALITY 3-BAR DARK CHART (LEBIH CEPAT / ON SCHEDULE / DELAY ETA)
// =============================================================================
export function Slide5PunctualityChart({
  lebihCepat,
  onSchedule,
  delayEta,
  accentHex,
}: {
  lebihCepat: number;
  onSchedule: number;
  delayEta: number;
  accentHex: string;
}) {
  const items = [
    { label: "LEBIH CEPAT", value: lebihCepat, color: "#38BDF8" },
    { label: "ON SCHEDULE", value: onSchedule, color: "#16E028" },
    { label: "DELAY ETA", value: delayEta, color: "#FF0000" },
  ];
  const maxVal = Math.max(1, ...items.map((x) => x.value));
  const w = 270;
  const h = 195;
  const padL = 18;
  const padR = 18;
  const padT = 30;
  const padB = 42;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const slotW = plotW / 3;
  const barW = 46;

  return (
    <div
      style={{
        background: "#0B0C0E",
        border: `2.5px solid ${accentHex}`,
        borderRadius: 6,
        overflow: "hidden",
        boxShadow: "0 4px 12px rgba(0,0,0,0.28)",
      }}
    >
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto", display: "block" }}>
        <text x={w / 2} y={17} textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="800">
          KETEPATAN JADWAL SANDAR KAPAL
        </text>
        <line x1={padL} y1={padT + plotH} x2={w - padR} y2={padT + plotH} stroke="#64748B" strokeWidth="1" />
        {items.map((it, idx) => {
          const cx = padL + idx * slotW + slotW / 2;
          const bh = it.value > 0 ? Math.max(16, (it.value / maxVal) * plotH) : 0;
          const y = padT + plotH - bh;
          return (
            <g key={it.label}>
              {bh > 0 && (
                <rect x={cx - barW / 2} y={y} width={barW} height={bh} fill={it.color} rx={2} />
              )}
              <text
                x={cx}
                y={bh > 22 ? y + bh / 2 + 4 : padT + plotH - bh - 5}
                textAnchor="middle"
                fill={it.value > 0 && bh > 22 ? "#FFFFFF" : "#94A3B8"}
                fontSize="13"
                fontWeight="900"
              >
                {it.value > 0 ? it.value : "0"}
              </text>
              <text x={cx} y={padT + plotH + 15} textAnchor="middle" fill="#FFFFFF" fontSize="8.2" fontWeight="800">
                {it.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div style={{ height: 8, background: accentHex }} />
    </div>
  );
}

// =============================================================================
// SLIDE 6: SHIP'S WHEEL (HELM) MARKET SHARE DOUGHNUT CHART
// =============================================================================
export function Slide6ShipWheelChart({
  lineGroup,
  sharePct,
  hiHex,
}: {
  lineGroup: string;
  sharePct: number;
  hiHex: string;
}) {
  const clamped = Math.max(0, Math.min(100, sharePct));
  const othersPct = 100 - clamped;
  const cx = 120;
  const cy = 112;
  const r = 60;
  const strokeW = 28;
  const circ = 2 * Math.PI * r;
  const lineLen = (clamped / 100) * circ;
  const otherLen = circ - lineLen;

  // Compute label angles (starting from top -90deg clockwise)
  const midLineDeg = -90 + (clamped / 100) * 180;
  const midOtherDeg = -90 + (clamped / 100) * 360 + (othersPct / 100) * 180;
  const toXY = (deg: number, rad: number) => ({
    x: cx + rad * Math.cos((deg * Math.PI) / 180),
    y: cy + rad * Math.sin((deg * Math.PI) / 180),
  });
  const lineLbl = toXY(midLineDeg, r);
  const otherLbl = toXY(midOtherDeg, r);

  // 8 Ship's Helm wooden/golden spokes
  const spokes = [0, 45, 90, 135, 180, 225, 270, 315];

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <svg viewBox="0 0 240 225" style={{ width: "100%", maxWidth: 220, height: "auto", display: "block" }}>
        {/* Ship Wheel Spokes & Handles */}
        {spokes.map((deg) => {
          const p1 = toXY(deg, 18);
          const p2 = toXY(deg, 92);
          const knob = toXY(deg, 95);
          return (
            <g key={deg}>
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke="#B45309"
                strokeWidth="5.5"
                strokeLinecap="round"
              />
              <circle cx={knob.x} cy={knob.y} r="4.5" fill="#D97706" stroke="#78350F" strokeWidth="1.2" />
            </g>
          );
        })}

        {/* Outer wooden rim highlight */}
        <circle cx={cx} cy={cy} r={r + strokeW / 2 + 2} fill="none" stroke="#92400E" strokeWidth="2.5" opacity="0.65" />

        {/* Doughnut slices: Red OTHERS background ring + Green Selected Line overlay */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="#EF0E1E"
          strokeWidth={strokeW}
        />
        {clamped > 0 && (
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={hiHex}
            strokeWidth={strokeW}
            strokeDasharray={`${lineLen} ${otherLen}`}
            transform={`rotate(-90 ${cx} ${cy})`}
          />
        )}

        {/* Inner white ring & hub */}
        <circle cx={cx} cy={cy} r={r - strokeW / 2} fill="#FFFFFF" opacity="0.18" />
        <circle cx={cx} cy={cy} r="17" fill="#B45309" stroke="#FDE68A" strokeWidth="3" />
        <circle cx={cx} cy={cy} r="6" fill="#FEF3C7" />

        {/* Percentage labels on ring */}
        {clamped >= 8 && (
          <text
            x={lineLbl.x}
            y={lineLbl.y + 4}
            textAnchor="middle"
            fill="#0F172A"
            fontSize="13"
            fontWeight="900"
          >
            {clamped}%
          </text>
        )}
        {othersPct >= 8 && (
          <text
            x={otherLbl.x}
            y={otherLbl.y + 4}
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="13"
            fontWeight="900"
          >
            {othersPct}%
          </text>
        )}
      </svg>

      {/* Legend pills directly underneath matching PDF Slide 6 */}
      <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 2 }}>
        <span
          style={{
            background: "#EF0E1E",
            color: "#FFFFFF",
            fontWeight: 800,
            fontSize: 10,
            padding: "3px 10px",
            borderRadius: 4,
            boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
          }}
        >
          OTHERS
        </span>
        <span
          style={{
            background: hiHex,
            color: "#0F172A",
            fontWeight: 900,
            fontSize: 10,
            padding: "3px 10px",
            borderRadius: 4,
            boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
          }}
        >
          {lineGroup}
        </span>
      </div>
    </div>
  );
}

// =============================================================================
// SLIDE 7: DUAL STACKED DARK LINE CHARTS (U/S/H & ET/BT vs KSOP RED LINE)
// =============================================================================
export function Slide7UshEtBtCharts({
  vessels,
  ushKsop,
  etBtKsop,
}: {
  vessels: VesselCallWithKPI[];
  ushKsop: number;
  etBtKsop: number;
}) {
  const labels = vessels.map((v) =>
    v.vessel_name.replace(/^MV\.\s*/i, "").slice(0, 12)
  );
  const ushVals = vessels.map((v) => Math.round(v.kpi.ush));
  const etbtVals = vessels.map((v) => Math.round(v.kpi.et_bt_ratio * 100));

  const renderMiniLine = (
    title: string,
    values: number[],
    ksop: number,
    seriesLabel: string,
    lineColor: string,
    isPct: boolean
  ) => {
    const w = 390;
    const h = 152;
    const padL = 32;
    const padR = 62;
    const padT = 22;
    const padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const rawMax = Math.max(ksop * 1.2, ...values, isPct ? 80 : 200);
    const yMax = isPct ? Math.ceil(rawMax / 20) * 20 : Math.ceil(rawMax / 50) * 50;
    const n = Math.max(1, values.length);
    const xAt = (i: number) => (n === 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW);
    const yAt = (v: number) => padT + plotH * (1 - Math.max(0, v) / yMax);

    const pts = values.map((v, i) => `${xAt(i)},${yAt(v)}`).join(" ");
    const ksopY = yAt(ksop);

    return (
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto", display: "block" }}>
        <text x={(padL + w - padR) / 2} y={14} textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="800">
          {title}
        </text>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + plotH * (1 - t);
          const val = Math.round(yMax * t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="rgba(255,255,255,0.14)" strokeWidth="0.9" />
              <text x={padL - 5} y={y + 3} textAnchor="end" fill="#CBD5E1" fontSize="8">
                {isPct ? `${val}%` : val}
              </text>
            </g>
          );
        })}

        {/* Red KSOP horizontal target line */}
        <line x1={padL} y1={ksopY} x2={w - padR} y2={ksopY} stroke="#FF1E1E" strokeWidth="2.2" />

        {/* Data polyline + markers */}
        {values.length > 1 && (
          <polyline fill="none" stroke={lineColor} strokeWidth="2.2" points={pts} />
        )}
        {values.map((v, i) => {
          const cx = xAt(i);
          const cy = yAt(v);
          return (
            <g key={i}>
              <circle cx={cx} cy={cy} r="3.4" fill={lineColor} stroke="#1E2026" strokeWidth="1" />
              <text
                x={cx}
                y={padT + plotH + 10}
                textAnchor="end"
                transform={`rotate(-26 ${cx} ${padT + plotH + 10})`}
                fill="#E2E8F0"
                fontSize="7"
                fontWeight="600"
              >
                {labels[i]}
              </text>
            </g>
          );
        })}

        {/* Right legend */}
        <g transform={`translate(${w - padR + 8}, ${padT + plotH / 2 - 14})`}>
          <line x1={0} y1={6} x2={14} y2={6} stroke={lineColor} strokeWidth="2.2" />
          <circle cx={7} cy={6} r="2.6" fill={lineColor} />
          <text x={18} y={9} fill="#FFFFFF" fontSize="8" fontWeight="700">
            {seriesLabel}
          </text>
          <line x1={0} y1={22} x2={14} y2={22} stroke="#FF1E1E" strokeWidth="2.2" />
          <text x={18} y={25} fill="#FFFFFF" fontSize="8" fontWeight="700">
            KSOP
          </text>
        </g>
      </svg>
    );
  };

  return (
    <div
      style={{
        background: "#26282E",
        border: "1px solid #475569",
        borderRadius: 6,
        padding: "6px 6px 4px",
        display: "flex",
        flexDirection: "column",
        gap: 6,
        boxShadow: "0 4px 12px rgba(0,0,0,0.25)",
      }}
    >
      {renderMiniLine("U/S/H", ushVals, ushKsop, "USH", "#16E028", false)}
      <div style={{ height: 1, background: "rgba(255,255,255,0.14)" }} />
      {renderMiniLine("ET/BT", etbtVals, etBtKsop, "ET/BT", "#FACC15", true)}
    </div>
  );
}

// =============================================================================
// SLIDE 8: YOR REALIZATION (YELLOW) & YOR PREDICTION (ORANGE) LINE CHARTS
// =============================================================================
export function Slide8YorCharts({
  realValues,
  predValues,
  ksopTarget,
  monthUp,
  year,
  nextMonthLabel,
  realPlan,
  realActual,
  predPlan,
  borderHex,
}: {
  realValues: number[];
  predValues: number[];
  ksopTarget: number;
  monthUp: string;
  year: number;
  nextMonthLabel: string;
  realPlan: number;
  realActual: number;
  predPlan: number;
  borderHex: string;
}) {
  const renderYorBox = (
    bgHex: string,
    title: string,
    legendMonth: string,
    values: number[]
  ) => {
    const safe = values.length > 0 ? values : [50];
    const w = 660;
    const h = 152;
    const padL = 36;
    const padR = 16;
    const padT = 26;
    const padB = 30;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const maxV = Math.max(100, ksopTarget + 15, ...safe);
    const yMax = Math.ceil(maxV / 20) * 20;
    const n = safe.length;
    const xAt = (i: number) => (n === 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW);
    const yAt = (v: number) => padT + plotH * (1 - Math.max(0, v) / yMax);

    let minIdx = 0;
    let maxIdx = 0;
    safe.forEach((v, i) => {
      if (v < safe[minIdx]) minIdx = i;
      if (v > safe[maxIdx]) maxIdx = i;
    });

    const pts = safe.map((v, i) => `${xAt(i)},${yAt(v)}`).join(" ");
    const ksopY = yAt(ksopTarget);

    return (
      <div
        style={{
          background: bgHex,
          border: `3px solid ${borderHex}`,
          borderRadius: 4,
          overflow: "hidden",
        }}
      >
        <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto", display: "block" }}>
          <text x={w / 2} y={17} textAnchor="middle" fill="#1E293B" fontSize="13" fontWeight="900">
            {title}
          </text>

          {/* Gridlines */}
          {[0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => {
            const y = padT + plotH * (1 - t);
            const val = Math.round(yMax * t);
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="rgba(15,23,42,0.16)" strokeWidth="0.8" />
                <text x={padL - 5} y={y + 3} textAnchor="end" fill="#1E293B" fontSize="8" fontWeight="700">
                  {val}%
                </text>
              </g>
            );
          })}

          {/* Red KSOP target line */}
          <line x1={padL} y1={ksopY} x2={w - padR} y2={ksopY} stroke="#DC2626" strokeWidth="2.3" />

          {/* Blue connected YOR line */}
          {safe.length > 1 && (
            <polyline fill="none" stroke="#0284C7" strokeWidth="2.2" points={pts} />
          )}

          {/* Circular markers + day numbers + min/max callouts */}
          {safe.map((v, i) => {
            const cx = xAt(i);
            const cy = yAt(v);
            const isExt = i === minIdx || i === maxIdx;
            return (
              <g key={i}>
                <circle cx={cx} cy={cy} r={isExt ? 3.8 : 2.8} fill="#0369A1" stroke="#FFFFFF" strokeWidth="0.9" />
                {isExt && (
                  <text
                    x={cx}
                    y={i === maxIdx ? Math.max(padT + 9, cy - 6) : Math.min(padT + plotH - 2, cy + 12)}
                    textAnchor="middle"
                    fill="#0F172A"
                    fontSize="9"
                    fontWeight="900"
                  >
                    {v}%
                  </text>
                )}
                <text x={cx} y={padT + plotH + 11} textAnchor="middle" fill="#1E293B" fontSize="7.8" fontWeight="700">
                  {i + 1}
                </text>
              </g>
            );
          })}

          {/* Bottom legend */}
          <g transform={`translate(${w / 2 - 75}, ${h - 9})`}>
            <line x1={0} y1={0} x2={16} y2={0} stroke="#DC2626" strokeWidth="2.3" />
            <text x={20} y={3} fill="#1E293B" fontSize="8.5" fontWeight="800">
              KSOP
            </text>
            <line x1={68} y1={0} x2={86} y2={0} stroke="#0284C7" strokeWidth="2.2" />
            <circle cx={77} cy={0} r="2.6" fill="#0369A1" />
            <text x={90} y={3} fill="#1E293B" fontSize="8.5" fontWeight="800">
              {legendMonth}
            </text>
          </g>
        </svg>
      </div>
    );
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 128px", gap: 10, alignItems: "stretch" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
        {renderYorBox("#FFF200", `YOR REALIZATION ${monthUp} ${year}`, monthUp, realValues)}
        {renderYorBox("#FFA800", `YOR PREDICTION ${nextMonthLabel}`, nextMonthLabel.split(" ")[0], predValues)}
      </div>

      {/* Right stacked boxes with blue connector */}
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 8, position: "relative" }}>
        <div
          style={{
            background: "#FFF200",
            color: "#0F172A",
            border: `2.5px solid ${borderHex}`,
            borderRadius: 4,
            padding: "8px 6px",
            textAlign: "center",
            fontSize: 10.5,
            fontWeight: 800,
            fontStyle: "italic",
            lineHeight: 1.35,
          }}
        >
          <div>Planning =</div>
          <div className="mono">{realPlan.toLocaleString("id-ID")}</div>
          <div style={{ marginTop: 3 }}>Realisasi =</div>
          <div className="mono">{realActual.toLocaleString("id-ID")}</div>
        </div>

        <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
          <div
            style={{
              position: "absolute",
              left: -12,
              width: 12,
              height: 3,
              background: borderHex,
            }}
          />
          <div
            style={{
              width: "100%",
              background: borderHex,
              color: "#FFFFFF",
              borderRadius: 8,
              padding: "12px 6px",
              textAlign: "center",
              fontWeight: 900,
              fontSize: 11,
              lineHeight: 1.35,
            }}
          >
            <div>STANDAR KSOP</div>
            <div className="mono" style={{ fontSize: 18, marginTop: 2 }}>
              {ksopTarget}%
            </div>
          </div>
        </div>

        <div
          style={{
            background: "#FFA800",
            color: "#0F172A",
            border: `2.5px solid ${borderHex}`,
            borderRadius: 4,
            padding: "12px 6px",
            textAlign: "center",
            fontSize: 10.5,
            fontWeight: 800,
            fontStyle: "italic",
            lineHeight: 1.4,
          }}
        >
          <div>Planning =</div>
          <div className="mono" style={{ fontSize: 12.5 }}>
            {predPlan.toLocaleString("id-ID")}
          </div>
        </div>
      </div>
    </div>
  );
}
