"use client";

import React, { useState } from "react";

export interface KegiatanItem {
  name: string;
  disc: number;
  load: number;
  total: number;
}

export interface MetricItem {
  name: string;
  ush: number;
  etbt: number;
}

function splitVesselLabel(raw: string): [string, string] {
  const s = String(raw || "").trim().replace(/^MV\.\s*/i, "");
  const parts = s.split(/\.\s+/);
  if (parts.length >= 2) {
    const last = parts.pop() || "";
    const first = parts.join(". ").trim();
    return [first.length > 15 ? first.slice(0, 14) + "…" : first, last];
  }
  const m = /^(.*?)\s*\(([^)]+)\)$/.exec(s);
  if (m) return [m[1].length > 15 ? m[1].slice(0, 14) + "…" : m[1], m[2]];
  return [s.length > 15 ? s.slice(0, 14) + "…" : s, ""];
}

function splitCompactAxisLines(raw: string): [string, string, string] {
  const s = String(raw || "").trim().replace(/^MV\.\s*/i, "");
  let name = s;
  let voy = "";
  const dotParts = s.split(/\.\s+/);
  if (dotParts.length >= 2) {
    voy = dotParts.pop() || "";
    name = dotParts.join(" ").trim();
  } else {
    const m = /^(.*?)\s*\(([^)]+)\)$/.exec(s);
    if (m) {
      name = m[1].trim();
      voy = m[2].trim();
    }
  }
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length >= 2 && name.length > 10) {
    const l1 = words[0].length > 11 ? words[0].slice(0, 10) + "…" : words[0];
    const rest = words.slice(1).join(" ");
    const l2 = rest.length > 11 ? rest.slice(0, 10) + "…" : rest;
    return [l1, l2, voy];
  }
  return [name.length > 11 ? name.slice(0, 10) + "…" : name, "", voy];
}

export function ExcelKegiatanChart({ items, title }: { items: KegiatanItem[]; title: string }) {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  if (!items.length) return <div style={{ color: "var(--text-muted)", padding: 32, textAlign: "center" }}>Belum ada data.</div>;

  const padL = 112, padR = 28, padT = 52, plotH = 205;
  const minPlotW = 920;
  const naturalColW = items.length <= 6 ? Math.floor(minPlotW / items.length) : 138;
  const colW = Math.max(122, naturalColW);
  const plotW = Math.max(minPlotW, items.length * colW);
  const effectiveColW = plotW / items.length;
  const baseY = padT + plotH;
  const tblY = baseY + 14;
  const hdrH = items.some((x) => splitVesselLabel(x.name)[1]) ? 44 : 34;
  const tableTop = tblY + hdrH;
  const rowH = 30;
  const W = padL + plotW + padR;
  const H = tableTop + rowH * 3 + 14;
  const rawMax = Math.max(100, ...items.map((x) => Math.max(x.disc, x.load, x.total)));
  const stepTick = Math.pow(10, Math.floor(Math.log10(rawMax))) / 2;
  const maxV = Math.ceil((rawMax * 1.08) / stepTick) * stepTick;
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="excel-chart-stage" style={{ position: "relative" }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{
          width: "100%",
          minWidth: Math.min(W, 680),
          maxHeight: 410,
          height: "auto",
          display: "block",
          margin: "0 auto",
        }}
      >
        <defs>
          <linearGradient id="nxGBar1" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--nx-bar1)" />
            <stop offset="100%" stopColor="var(--nx-bar1)" stopOpacity="0.52" />
          </linearGradient>
          <linearGradient id="nxGBar2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--nx-bar2)" />
            <stop offset="100%" stopColor="var(--nx-bar2)" stopOpacity="0.52" />
          </linearGradient>
          <linearGradient id="nxGBar3" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--nx-bar3)" />
            <stop offset="100%" stopColor="var(--nx-bar3)" stopOpacity="0.55" />
          </linearGradient>
        </defs>
        <text x={W / 2} y={26} textAnchor="middle" fill="var(--text-primary)" fontSize="14" fontWeight="800" letterSpacing="0.8">{title}</text>
        {ticks.map((f, i) => {
          const y = baseY - plotH * f;
          return (
            <g key={i}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--border)" strokeDasharray={f === 0 ? "" : "4 4"} />
              <text x={padL - 12} y={y + 4} textAnchor="end" fill="var(--text-muted)" fontSize="12" className="mono">
                {Math.round(maxV * f).toLocaleString("id-ID")}
              </text>
            </g>
          );
        })}

        <rect x={14} y={tblY} width={W - padR - 14} height={hdrH + rowH * 3} rx={10} fill="var(--bg-subtle)" stroke="var(--border)" />
        {[
          { l: "BONGKAR", c: "var(--nx-bar1)", y: tableTop },
          { l: "MUAT", c: "var(--nx-bar2)", y: tableTop + rowH },
          { l: "TOTAL", c: "var(--nx-bar3)", y: tableTop + rowH * 2 },
        ].map((r) => (
          <g key={r.l}>
            <line x1={14} y1={r.y} x2={W - padR} y2={r.y} stroke="var(--border)" />
            <rect x={24} y={r.y + 9} width={11} height={11} rx={3} fill={r.c} />
            <text x={42} y={r.y + 19} fill="var(--text-primary)" fontSize="12" fontWeight="700">{r.l}</text>
          </g>
        ))}

        {items.map((it, i) => {
          const x0 = padL + i * effectiveColW;
          const cx = x0 + effectiveColW / 2;
          const bw = Math.min(26, Math.max(14, Math.floor((effectiveColW - 36) / 3)));
          const gap = 6;
          const hD = (it.disc / maxV) * plotH;
          const hL = (it.load / maxV) * plotH;
          const hT = (it.total / maxV) * plotH;
          const bx0 = cx - (bw * 3 + gap * 2) / 2;
          const [l1, l2] = splitVesselLabel(it.name);

          const hover = (label: string, val: number) => ({
            onMouseEnter: (e: React.MouseEvent) => setTip({ text: `${it.name} • ${label}: ${val.toLocaleString("id-ID")} unit`, x: e.clientX, y: e.clientY }),
            onMouseMove: (e: React.MouseEvent) => setTip({ text: `${it.name} • ${label}: ${val.toLocaleString("id-ID")} unit`, x: e.clientX, y: e.clientY }),
            onMouseLeave: () => setTip(null),
          });

          return (
            <g key={i}>
              <line x1={x0} y1={tblY} x2={x0} y2={tableTop + rowH * 3} stroke="var(--border)" />
              <rect className="excel-bar" x={bx0} y={baseY - hD} width={bw} height={Math.max(0, hD)} rx={4} fill="url(#nxGBar1)" {...hover("BONGKAR", it.disc)} />
              <rect className="excel-bar" x={bx0 + bw + gap} y={baseY - hL} width={bw} height={Math.max(0, hL)} rx={4} fill="url(#nxGBar2)" {...hover("MUAT", it.load)} />
              <rect className="excel-bar" x={bx0 + (bw + gap) * 2} y={baseY - hT} width={bw} height={Math.max(0, hT)} rx={4} fill="url(#nxGBar3)" {...hover("TOTAL", it.total)} />
              <text x={cx} y={l2 ? tblY + 17 : tblY + 21} textAnchor="middle" fill="var(--text-primary)" fontSize="11" fontWeight="800">{l1}</text>
              {l2 && <text x={cx} y={tblY + 33} textAnchor="middle" fill="var(--text-muted)" fontSize="10.5" className="mono">{l2}</text>}
              <text x={cx} y={tableTop + 20} textAnchor="middle" fill="var(--nx-bar1)" fontSize="11.5" fontWeight="700" className="mono">{it.disc ? it.disc.toLocaleString("id-ID") : "-"}</text>
              <text x={cx} y={tableTop + rowH + 20} textAnchor="middle" fill="var(--nx-bar2)" fontSize="11.5" fontWeight="700" className="mono">{it.load ? it.load.toLocaleString("id-ID") : "-"}</text>
              <text x={cx} y={tableTop + rowH * 2 + 20} textAnchor="middle" fill="var(--nx-bar3)" fontSize="11.5" fontWeight="800" className="mono">{it.total ? it.total.toLocaleString("id-ID") : "-"}</text>
            </g>
          );
        })}
      </svg>
      {tip && (
        <div className="excel-tooltip" style={{ left: Math.min(typeof window !== "undefined" ? window.innerWidth - 260 : 500, tip.x + 12), top: Math.max(12, tip.y - 38) }}>
          {tip.text}
        </div>
      )}
    </div>
  );
}

export function ExcelLineChart({
  title,
  items,
  field,
  seriesName,
  lineColor,
  ksopVal,
  unit = "",
  fixedMax = 0,
}: {
  title: string;
  items: MetricItem[];
  field: "ush" | "etbt";
  seriesName: string;
  lineColor: string;
  ksopVal: number;
  unit?: string;
  fixedMax?: number;
}) {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  if (!items.length) return <div style={{ color: "var(--text-muted)", padding: 32, textAlign: "center" }}>Belum ada data.</div>;

  const padL = 52, padR = 86, padT = 54, plotH = 192, padB = 64;
  const minPlotW = 500;
  const plotW = Math.max(minPlotW, items.length * 96);
  const colW = plotW / items.length;
  const W = padL + plotW + padR;
  const H = padT + plotH + padB;

  const vals = items.map((x) => Number(x[field]) || 0);
  const peak = Math.max(...vals, ksopVal, 10);
  const maxV = fixedMax ? Math.max(fixedMax, Math.ceil((peak * 1.15) / 10) * 10) : Math.max(ksopVal + 60, Math.ceil((peak * 1.2) / 25) * 25);
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const ksopY = padT + plotH - (Math.min(maxV, ksopVal) / maxV) * plotH;

  const pts = items.map((it, i) => {
    const v = Number(it[field]) || 0;
    const x = padL + i * colW + colW / 2;
    const y = padT + plotH - (Math.min(maxV, v) / maxV) * plotH;
    return { x, y, v, name: it.name };
  });

  let splinePath = "";
  pts.forEach((p, i) => {
    if (i === 0) splinePath += `M ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    else {
      const prev = pts[i - 1];
      const midX = ((prev.x + p.x) / 2).toFixed(1);
      splinePath += ` C ${midX} ${prev.y.toFixed(1)}, ${midX} ${p.y.toFixed(1)}, ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    }
  });
  const areaPath =
    pts.length > 1
      ? `${splinePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : "";
  const gradId = `nxArea_${field}`;

  return (
    <div className="excel-chart-stage" style={{ position: "relative" }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{
          width: "100%",
          minWidth: Math.min(W, 440),
          maxHeight: 335,
          height: "auto",
          display: "block",
          margin: "0 auto",
        }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={lineColor} stopOpacity="0.32" />
            <stop offset="100%" stopColor={lineColor} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <text x={(padL + plotW) / 2} y={26} textAnchor="middle" fill="var(--text-primary)" fontSize="14" fontWeight="800" letterSpacing="0.8">{title}</text>
        {ticks.map((f, i) => {
          const y = padT + plotH - plotH * f;
          return (
            <g key={i}>
              <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="var(--border)" strokeDasharray={f === 0 ? "" : "4 4"} />
              <text x={padL - 10} y={y + 4} textAnchor="end" fill="var(--text-muted)" fontSize="11.5" className="mono">{Math.round(maxV * f)}{unit}</text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
        <line x1={padL} y1={ksopY} x2={padL + plotW} y2={ksopY} stroke="var(--nx-ksop)" strokeWidth="2.4" strokeDasharray="6 4" />
        {pts.length > 1 && (
          <path d={splinePath} fill="none" stroke={lineColor} strokeWidth="3.2" strokeLinecap="round" />
        )}

        {pts.map((p, i) => {
          const [l1, l2, voy] = splitCompactAxisLines(p.name);
          const lbl = unit === "%" ? `${p.v.toFixed(1)}%` : p.v.toFixed(1);
          return (
            <g key={i}>
              <circle cx={p.x} cy={ksopY} r={4} fill="var(--nx-ksop)" stroke="var(--bg-surface)" strokeWidth="1.5" />
              <circle
                className="excel-dot"
                cx={p.x}
                cy={p.y}
                r={6}
                fill={lineColor}
                stroke="var(--bg-surface)"
                strokeWidth="2.5"
                onMouseEnter={(e) => setTip({ text: `${p.name} • ${seriesName}: ${lbl} (KSOP ${ksopVal}${unit})`, x: e.clientX, y: e.clientY })}
                onMouseMove={(e) => setTip({ text: `${p.name} • ${seriesName}: ${lbl} (KSOP ${ksopVal}${unit})`, x: e.clientX, y: e.clientY })}
                onMouseLeave={() => setTip(null)}
              />
              <text x={p.x} y={Math.max(44, p.y - 12)} textAnchor="middle" fill="var(--text-primary)" fontSize="11.5" fontWeight="700" className="mono">{Math.round(p.v)}{unit}</text>
              <text x={p.x} y={padT + plotH + 18} textAnchor="middle" fill="var(--text-primary)" fontSize="10.2" fontWeight="700">{l1}</text>
              {l2 && <text x={p.x} y={padT + plotH + 31} textAnchor="middle" fill="var(--text-primary)" fontSize="10" fontWeight="600">{l2}</text>}
              {voy && (
                <text x={p.x} y={padT + plotH + (l2 ? 44 : 33)} textAnchor="middle" fill="var(--text-muted)" fontSize="9.8" className="mono">
                  {voy}
                </text>
              )}
            </g>
          );
        })}

        <g transform={`translate(${padL + plotW + 14}, ${padT + plotH / 2 - 22})`}>
          <line x1={0} y1={8} x2={22} y2={8} stroke={lineColor} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx={11} cy={8} r={4} fill={lineColor} />
          <text x={28} y={12} fill="var(--text-primary)" fontSize="12" fontWeight="700">{seriesName}</text>
          <line x1={0} y1={34} x2={22} y2={34} stroke="var(--nx-ksop)" strokeWidth="2.8" strokeDasharray="4 3" />
          <circle cx={11} cy={34} r={4} fill="var(--nx-ksop)" />
          <text x={28} y={38} fill="var(--nx-ksop)" fontSize="12" fontWeight="700">KSOP</text>
        </g>
      </svg>
      {tip && (
        <div className="excel-tooltip" style={{ left: Math.min(typeof window !== "undefined" ? window.innerWidth - 260 : 500, tip.x + 12), top: Math.max(12, tip.y - 38) }}>
          {tip.text}
        </div>
      )}
    </div>
  );
}
