"use client";

import React from "react";

export default function AnimatedMaritimeBanner({
  uid = "dash",
  hideBadges = false,
}: {
  uid?: string;
  hideBadges?: boolean;
}) {
  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        background: "#07112B",
      }}
    >
      {/* Animated Ken Burns Container wrapping BOTH the authentic IPCC Tanjung Priok illustration & aligned SVG telemetry overlay */}
      <div
        className="nx-banner-pan"
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
        }}
      >
        <img
          src="/images/ipcc-terminal-banner.jpg"
          alt="Terminal PT Indonesia Kendaraan Terminal Tbk (IPCC) Tanjung Priok"
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "center center",
            display: "block",
          }}
        />

        {/* Synchronized Animated SVG Overlay (Floodlight Flares, Water Shimmer, Live CBU Loading Flow to PCC Stern Ramp) */}
        <svg
          viewBox="0 0 1000 562"
          preserveAspectRatio="xMidYMid slice"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
          }}
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`flare_${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.95" />
              <stop offset="40%" stopColor="#F59E0B" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={`cyanGlow_${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`vignette_${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#07112B" stopOpacity="0.32" />
              <stop offset="45%" stopColor="#07112B" stopOpacity="0.04" />
              <stop offset="100%" stopColor="#07112B" stopOpacity="0.52" />
            </linearGradient>
          </defs>

          {/* Subtle Executive Edge Vignette */}
          <rect x="0" y="0" width="1000" height="562" fill={`url(#vignette_${uid})`} />

          {/* Animated Harbor Water Shimmer Ripples (Left Basin) */}
          <g className="nx-water-shimmer">
            <line x1="24" y1="210" x2="112" y2="210" stroke="#7DD3FC" strokeWidth="2.2" strokeLinecap="round" opacity="0.65" />
            <line x1="42" y1="234" x2="128" y2="234" stroke="#BAE6FD" strokeWidth="1.8" strokeLinecap="round" opacity="0.5" />
            <line x1="16" y1="262" x2="96" y2="262" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
          </g>
          <g className="nx-water-shimmer" style={{ animationDelay: "-2.2s" }}>
            <line x1="65" y1="186" x2="132" y2="186" stroke="#FDE68A" strokeWidth="1.8" strokeLinecap="round" opacity="0.45" />
            <line x1="30" y1="288" x2="118" y2="288" stroke="#7DD3FC" strokeWidth="1.8" strokeLinecap="round" opacity="0.5" />
          </g>

          {/* Pulsing High-Mast Terminal Floodlight Flares (Matched to Exact Mast Locations) */}
          <circle cx="205" cy="200" r="24" fill={`url(#flare_${uid})`} className="nx-flare" />
          <circle cx="181" cy="338" r="28" fill={`url(#flare_${uid})`} className="nx-flare" style={{ animationDelay: "0.9s" }} />
          <circle cx="823" cy="204" r="30" fill={`url(#flare_${uid})`} className="nx-flare" style={{ animationDelay: "1.6s" }} />

          {/* Animated Live CBU Loading Flow Path: Gedung Parkir Ramp -> Yard -> PCC Stern Ramp */}
          <path
            d="M 785 408 Q 520 422 252 332 T 156 226"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.28"
          />
          <path
            d="M 785 408 Q 520 422 252 332 T 156 226"
            fill="none"
            stroke="#7DD3FC"
            strokeWidth="2.8"
            strokeLinecap="round"
            className="nx-flow-dash"
          />

          {/* Live Pulsing Operational Telemetry Nodes */}
          {/* Node 1: PCC Car Carrier Stern Ramp */}
          <g transform="translate(156, 226)">
            <circle r="11" fill="none" stroke="#22D3EE" strokeWidth="2" className="nx-ping-ring" />
            <circle r="5" fill="#22D3EE" stroke="#FFFFFF" strokeWidth="1.8" />
          </g>
          {/* Node 2: Gedung Parkir IPCC Side Ramp */}
          <g transform="translate(785, 408)">
            <circle r="11" fill="none" stroke="#F43F5E" strokeWidth="2" className="nx-ping-ring" style={{ animationDelay: "0.8s" }} />
            <circle r="5" fill="#F43F5E" stroke="#FFFFFF" strokeWidth="1.8" />
          </g>
          {/* Node 3: Staging Yard CBU */}
          <g transform="translate(468, 396)">
            <circle r="10" fill="none" stroke="#34D399" strokeWidth="2" className="nx-ping-ring" style={{ animationDelay: "1.5s" }} />
            <circle r="4.5" fill="#34D399" stroke="#FFFFFF" strokeWidth="1.6" />
          </g>
        </svg>
      </div>

      {!hideBadges && (
        <>
          {/* Crisp Floating Corner Status Badge */}
          <div
            style={{
              position: "absolute",
              top: 12,
              right: 12,
              padding: "5px 11px",
              borderRadius: 999,
              background: "rgba(7, 17, 43, 0.72)",
              backdropFilter: "blur(8px)",
              border: "1px solid rgba(56, 189, 248, 0.38)",
              color: "#E0F2FE",
              fontSize: 11.5,
              fontWeight: 800,
              letterSpacing: "0.04em",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              pointerEvents: "none",
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                background: "#34D399",
                boxShadow: "0 0 8px #34D399",
              }}
            />
            <span>IPCC TANJUNG PRIOK • TPT II</span>
          </div>

          {/* Subtle Bottom Operational Legend Strip */}
          <div
            style={{
              position: "absolute",
              left: 12,
              bottom: 10,
              right: 12,
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              pointerEvents: "none",
            }}
          >
            <span style={{ padding: "3px 9px", borderRadius: 8, background: "rgba(7,17,43,0.72)", backdropFilter: "blur(6px)", border: "1px solid rgba(255,255,255,0.14)", color: "#7DD3FC", fontSize: 11, fontWeight: 700 }}>
              ● Dermaga PCC RoRo
            </span>
            <span style={{ padding: "3px 9px", borderRadius: 8, background: "rgba(7,17,43,0.72)", backdropFilter: "blur(6px)", border: "1px solid rgba(255,255,255,0.14)", color: "#FDA4AF", fontSize: 11, fontWeight: 700 }}>
              ● Gedung Parkir IPCC
            </span>
            <span style={{ padding: "3px 9px", borderRadius: 8, background: "rgba(7,17,43,0.72)", backdropFilter: "blur(6px)", border: "1px solid rgba(255,255,255,0.14)", color: "#6EE7B7", fontSize: 11, fontWeight: 700 }}>
              ● Alur Muat CBU Aktif
            </span>
          </div>
        </>
      )}
    </div>
  );
}
