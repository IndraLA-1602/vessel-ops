"use client";

import React, { useState } from "react";
import { Lock, ShieldCheck, User } from "lucide-react";
import { setStoredToken } from "@/lib/client-auth";
import { UserSession } from "@/lib/types";

export default function LoginView({
  onSuccess,
}: {
  onSuccess: (user: UserSession) => void;
}) {
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login gagal.");
        setLoading(false);
        return;
      }
      if (data.token) {
        setStoredToken(data.token);
      }
      onSuccess(data.user);
    } catch {
      setError("Koneksi ke server bermasalah.");
      setLoading(false);
    }
  };

  const fillDemo = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
    setError("");
  };

  return (
    <div className="login-minimal">
      <div className="login-minimal-grid-bg" aria-hidden="true" />
      <div className="login-minimal-glow" aria-hidden="true" />

      <div className="login-content-grid">
        {/* Left: Clean Corporate Identity & Brief Info */}
        <section className="login-welcome">
          <div className="login-logo-pill">
            <img
              src="/images/pelindo-ipcc-logo.png"
              alt="Pelindo Multi Terminal — IPCC Terminal Kendaraan"
              style={{ height: 38, width: "auto", objectFit: "contain", display: "block" }}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 480 }}>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#38BDF8" }}>
              PT Indonesia Kendaraan Terminal Tbk (IPCC)
            </div>

            <h1 className="login-welcome-title">
              RENDAL Vessel Ops
            </h1>

            <p className="login-welcome-desc">
              Portal terpadu pengendalian operasi kapal RoRo / PCC Terminal Tanjung Priok (TPT II), evaluasi kinerja pelayaran, Track &amp; Trace Near-Miss HSSE, Studio PPT, dan arsip notulensi rapat bulanan.
            </p>
          </div>

          <div className="login-feature-list">
            <div className="login-feature-item">
              <span className="login-feature-dot" />
              <span>Realisasi Kapal &amp; Rekapitulasi Excel (.xlsx)</span>
            </div>
            <div className="login-feature-item">
              <span className="login-feature-dot" />
              <span>Track &amp; Trace Near-Miss HSSE &amp; Arsip Notulensi</span>
            </div>
            <div className="login-feature-item">
              <span className="login-feature-dot" />
              <span>Studio Presentasi PowerPoint (.pptx) Otomatis</span>
            </div>
          </div>
        </section>

        {/* Right: Clean Minimal Login Form */}
        <section className="login-form-col">
          <div className="login-glass-card">
            <div style={{ marginBottom: 22 }}>
              <h2 style={{ fontSize: 21, fontWeight: 800, color: "#F8FAFC", letterSpacing: "-0.015em", margin: 0 }}>
                Masuk ke Sistem
              </h2>
              <p style={{ fontSize: 13, color: "#94A3B8", marginTop: 4, lineHeight: 1.5 }}>
                Silakan masuk dengan akun operasional Anda.
              </p>
            </div>

            {error && <div className="alert alert-error">{error}</div>}

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="field">
                <label htmlFor="login-username" style={{ color: "#CBD5E1" }}>Username</label>
                <div style={{ position: "relative" }}>
                  <User
                    size={15}
                    style={{
                      position: "absolute",
                      left: 11,
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "#64748B",
                    }}
                  />
                  <input
                    id="login-username"
                    type="text"
                    className="input login-dark-input"
                    style={{ paddingLeft: 34 }}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Masukkan username"
                    required
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="login-password" style={{ color: "#CBD5E1" }}>Password</label>
                <div style={{ position: "relative" }}>
                  <Lock
                    size={15}
                    style={{
                      position: "absolute",
                      left: 11,
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "#64748B",
                    }}
                  />
                  <input
                    id="login-password"
                    type="password"
                    className="input login-dark-input"
                    style={{ paddingLeft: 34 }}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password"
                    required
                  />
                </div>
              </div>

              <button
                id="btn-login-submit"
                type="submit"
                className="btn btn-primary"
                style={{ width: "100%", padding: "11px 14px", marginTop: 4 }}
                disabled={loading}
              >
                <ShieldCheck size={16} />
                <span>{loading ? "Memverifikasi..." : "Masuk"}</span>
              </button>
            </form>

            <div className="demo-accounts" style={{ borderTopColor: "rgba(148, 163, 184, 0.16)" }}>
              <div style={{ fontSize: 11.5, fontWeight: 600, color: "#94A3B8" }}>
                Akses Cepat Akun Demo:
              </div>
              <div className="demo-btn-row">
                <button
                  type="button"
                  className="btn btn-sm login-demo-btn"
                  onClick={() => fillDemo("admin", "admin123")}
                >
                  Admin
                </button>
                <button
                  type="button"
                  className="btn btn-sm login-demo-btn"
                  onClick={() => fillDemo("operator", "operator123")}
                >
                  Operator
                </button>
                <button
                  type="button"
                  className="btn btn-sm login-demo-btn"
                  onClick={() => fillDemo("viewer", "viewer123")}
                >
                  Viewer
                </button>
              </div>
              <div style={{ fontSize: 11, color: "#64748B", marginTop: 10, lineHeight: 1.5 }}>
                <strong style={{ color: "#CBD5E1" }}>Admin</strong>: full akses •{" "}
                <strong style={{ color: "#CBD5E1" }}>Operator</strong>: input/edit •{" "}
                <strong style={{ color: "#CBD5E1" }}>Viewer</strong>: lihat &amp; export
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
