"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, Presentation, ShieldAlert, Ship } from "lucide-react";
import AnimatedMaritimeBanner from "@/components/AnimatedMaritimeBanner";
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
      style={{
        borderRadius: 16,
        overflow: "hidden",
        marginBottom: 18,
        background: "linear-gradient(135deg,#07112B 0%,#0E234D 54%,#0A355C 100%)",
        border: "1px solid var(--border)",
        color: "#FFFFFF",
        boxShadow: "0 16px 36px -14px rgba(15,23,42,0.45)",
      }}
    >
      <div className="hero-banner-grid">
        <div
          style={{
            padding: "22px 24px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: 14,
          }}
        >
          <div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
              <span
                style={{
                  padding: "3px 10px",
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 700,
                  background: "rgba(56,189,248,0.16)",
                  border: "1px solid rgba(56,189,248,0.35)",
                  color: "#7DD3FC",
                }}
              >
                Terminal Kendaraan Internasional • {monthLabel} {year}
              </span>
              <span
                style={{
                  padding: "3px 10px",
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 700,
                  background: "rgba(16,185,129,0.16)",
                  border: "1px solid rgba(52,211,153,0.35)",
                  color: "#34D399",
                }}
              >
                ● Real-Time Analytics
              </span>
            </div>
            <h2 style={{ margin: 0, fontSize: 21, fontWeight: 900, lineHeight: 1.25 }}>
              Dashboard Kendali Operasi Kapal <span style={{ color: "#38BDF8" }}>PT IKT Tbk</span>
            </h2>
            <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "#CBD5E1", lineHeight: 1.55, maxWidth: 560 }}>
              Pantau realisasi kunjungan kapal, produktivitas bongkar muat (USH &amp; ET/BT), kepadatan dermaga (BOR), serta tindak lanjut Near-Miss bulanan secara terpadu.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10 }}>
            <div style={{ padding: "10px 12px", borderRadius: 10, background: "rgba(15,23,42,0.48)", border: "1px solid rgba(255,255,255,0.1)" }}>
              <div style={{ fontSize: 11.5, color: "#94A3B8" }}>Ketepatan Sandar</div>
              <div className="mono" style={{ fontSize: 15, fontWeight: 900, color: "#38BDF8", marginTop: 2 }}>{onSchPct}%</div>
            </div>
            <div style={{ padding: "10px 12px", borderRadius: 10, background: "rgba(15,23,42,0.48)", border: "1px solid rgba(255,255,255,0.1)" }}>
              <div style={{ fontSize: 11.5, color: "#94A3B8" }}>Near-Miss {year}</div>
              <div className="mono" style={{ fontSize: 15, fontWeight: 900, color: "#34D399", marginTop: 2 }}>
                {nmRate}% <span style={{ fontSize: 11, color: "#94A3B8", fontWeight: 600 }}>({nmClosed}/{nearMisses.length})</span>
              </div>
            </div>
            <div style={{ padding: "10px 12px", borderRadius: 10, background: "rgba(15,23,42,0.48)", border: "1px solid rgba(255,255,255,0.1)" }}>
              <div style={{ fontSize: 11.5, color: "#94A3B8" }}>Dalam Proses</div>
              <div className="mono" style={{ fontSize: 15, fontWeight: 900, color: "#FBBF24", marginTop: 2 }}>{nmActive}</div>
            </div>
            <div style={{ padding: "10px 12px", borderRadius: 10, background: "rgba(15,23,42,0.48)", border: "1px solid rgba(255,255,255,0.1)" }}>
              <div style={{ fontSize: 11.5, color: "#94A3B8" }}>Kendala Aktif</div>
              <div className="mono" style={{ fontSize: 15, fontWeight: 900, color: nmConstraints > 0 ? "#FB7185" : "#34D399", marginTop: 2 }}>
                {nmConstraints}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <Link href="/vessels" className="btn btn-primary btn-sm">
              <Ship size={14} /> Daftar Sheet Kapal
            </Link>
            <Link
              href="/nearmiss"
              className="btn btn-sm"
              style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.22)", color: "#FFFFFF" }}
            >
              <ShieldAlert size={14} /> Track &amp; Trace Near-Miss
            </Link>
            <Link
              href="/ppt"
              className="btn btn-sm"
              style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.22)", color: "#FFFFFF" }}
            >
              <Presentation size={14} /> Studio PPT
            </Link>
            <Link
              href="/notulensi"
              className="btn btn-sm"
              style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.22)", color: "#FFFFFF" }}
            >
              <FileText size={14} /> Notulensi Rapat
            </Link>
          </div>
        </div>

        <div className="hero-banner-visual">
          <AnimatedMaritimeBanner uid="dash" />
        </div>
      </div>
    </section>
  );
}
