"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, FileText, ShieldAlert } from "lucide-react";
import { apiFetch } from "@/lib/client-auth";
import { MONTH_NAMES_ID, NearMissRecord, VesselCallWithKPI } from "@/lib/types";

export default function BerthOpsCenter({
  vessels,
  allMonthVessels,
  year,
  month,
}: {
  vessels: VesselCallWithKPI[];
  allMonthVessels: VesselCallWithKPI[];
  year: number;
  month: number;
  activeTab: string;
}) {
  const [nearMisses, setNearMisses] = useState<NearMissRecord[]>([]);

  useEffect(() => {
    apiFetch(`/api/nearmiss?year=${year}&month=all`)
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setNearMisses(d.items || []))
      .catch(() => {});
  }, [year]);

  const monthLabel = MONTH_NAMES_ID[month - 1] || String(month);
  const srcList = vessels.length ? vessels : allMonthVessels;
  const onSchCount = srcList.filter(
    (v) => v.status_sandar === "ON SCHEDULE" || v.status_sandar === "LEBIH CEPAT"
  ).length;
  const onSchPct = srcList.length ? Math.round((onSchCount / srcList.length) * 100) : 0;

  const nmClosed = nearMisses.filter((n) => n.status === "CLOSED").length;
  const nmActive = nearMisses.filter((n) => n.status !== "CLOSED").length;
  const nmConstraints = nearMisses.filter((n) => (n.constraint_note || "").trim().length > 0).length;
  const nmRate = nearMisses.length ? Math.round((nmClosed / nearMisses.length) * 100) : 100;

  return (
    <section
      className="card"
      style={{
        marginBottom: 16,
        borderLeft: "4px solid var(--accent)",
      }}
    >
      <div
        className="card-body"
        style={{
          padding: "14px 18px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 14,
        }}
      >
        {/* Simple, clean title & period status */}
        <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 240 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: "var(--success)",
                display: "inline-block",
              }}
            />
            <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.04em", textTransform: "uppercase" }}>
              PT IKT Tbk • Terminal Kendaraan TPT II • {monthLabel} {year}
            </span>
          </div>
          <div style={{ fontSize: 15.5, fontWeight: 800, color: "var(--text-primary)" }}>
            Ringkasan Status Operasi &amp; HSSE Bulanan
          </div>
        </div>

        {/* Compact, clean operational status chips */}
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div
            style={{
              padding: "8px 14px",
              borderRadius: 10,
              background: "var(--bg-subtle)",
              border: "1px solid var(--border)",
              minWidth: 118,
            }}
          >
            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Ketepatan Sandar</div>
            <div className="mono" style={{ fontSize: 15, fontWeight: 800, color: "var(--accent)", marginTop: 1 }}>
              {onSchPct}%
            </div>
          </div>

          <div
            style={{
              padding: "8px 14px",
              borderRadius: 10,
              background: "var(--bg-subtle)",
              border: "1px solid var(--border)",
              minWidth: 136,
            }}
          >
            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Near-Miss {year}</div>
            <div className="mono" style={{ fontSize: 15, fontWeight: 800, color: "var(--success)", marginTop: 1 }}>
              {nmRate}%{" "}
              <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600 }}>
                ({nmClosed}/{nearMisses.length})
              </span>
            </div>
          </div>

          <div
            style={{
              padding: "8px 14px",
              borderRadius: 10,
              background: "var(--bg-subtle)",
              border: "1px solid var(--border)",
              minWidth: 104,
            }}
          >
            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Dalam Proses</div>
            <div className="mono" style={{ fontSize: 15, fontWeight: 800, color: "var(--warning)", marginTop: 1 }}>
              {nmActive}
            </div>
          </div>

          <div
            style={{
              padding: "8px 14px",
              borderRadius: 10,
              background: "var(--bg-subtle)",
              border: "1px solid var(--border)",
              minWidth: 104,
            }}
          >
            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Kendala Aktif</div>
            <div
              className="mono"
              style={{
                fontSize: 15,
                fontWeight: 800,
                color: nmConstraints > 0 ? "var(--danger)" : "var(--success)",
                marginTop: 1,
              }}
            >
              {nmConstraints}
            </div>
          </div>

          <div style={{ display: "flex", gap: 6 }}>
            <Link href="/nearmiss" className="btn btn-outline btn-sm" title="Buka Track & Trace Near-Miss">
              <ShieldAlert size={14} /> Near-Miss
            </Link>
            <Link href="/notulensi" className="btn btn-outline btn-sm" title="Buka Arsip Notulensi Rapat">
              <FileText size={14} /> Notulensi <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
