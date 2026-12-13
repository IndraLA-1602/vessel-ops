"use client";

import React, { useState } from "react";
import { Lock, ShieldCheck, User } from "lucide-react";
import AnimatedMaritimeBanner from "@/components/AnimatedMaritimeBanner";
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
    <div className="login-fullbleed">
      {/* FULL-BLEED ANIMATED PT IKT (IPCC) BACKGROUND */}
      <div className="login-bg-layer">
        <AnimatedMaritimeBanner uid="login" hideBadges />
      </div>

      {/* SMOOTH DIRECTIONAL LEFT-TO-RIGHT TRANSPARENT GRADIENT OVERLAY */}
      <div className="login-gradient-overlay" aria-hidden="true" />

      {/* FOREGROUND TWO-COLUMN CONTENT: FLOATING LEFT WELCOME + RIGHT LOGIN FORM */}
      <div className="login-content-grid">
        {/* Left Floating Welcome, Official Pelindo IPCC Logo & Brief Info (NO Card Box) */}
        <section className="login-welcome">
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              padding: "10px 18px",
              borderRadius: 16,
              background: "#FFFFFF",
              boxShadow: "0 16px 36px -12px rgba(0, 0, 0, 0.55)",
              width: "fit-content",
            }}
          >
            <img
              src="/images/pelindo-ipcc-logo.png"
              alt="Pelindo Multi Terminal — IPCC Terminal Kendaraan"
              style={{ height: 42, width: "auto", objectFit: "contain", display: "block" }}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 540 }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "5px 14px",
                borderRadius: 999,
                fontSize: 11.5,
                fontWeight: 800,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "#7DD3FC",
                background: "rgba(14, 165, 233, 0.16)",
                border: "1px solid rgba(56, 189, 248, 0.35)",
                backdropFilter: "blur(8px)",
                width: "fit-content",
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: "#34D399",
                  boxShadow: "0 0 8px #34D399",
                }}
              />
              <span>PT Indonesia Kendaraan Terminal Tbk (IPCC)</span>
            </div>

            <h1 className="login-welcome-title">
              Selamat Datang di <span style={{ color: "#38BDF8" }}>RENDAL Vessel Ops</span>
            </h1>

            <p className="login-welcome-desc">
              Portal pengendalian operasi kapal RoRo / PCC, monitoring realisasi bongkar muat bulanan Terminal Tanjung Priok (TPT II), Track &amp; Trace Near-Miss HSSE, dan Studio Presentasi Eksekutif terintegrasi.
            </p>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, fontSize: 12.5, fontWeight: 600 }}>
            <span className="login-pill">✓ Excel Dinamis (.xlsx)</span>
            <span className="login-pill">✓ Track &amp; Trace Near-Miss</span>
            <span className="login-pill">✓ Studio PPT 6 Tema</span>
          </div>
        </section>

        {/* Right Floating Executive Login Form Card */}
        <section className="login-form-col">
          <div className="login-glass-card">
            <div style={{ marginBottom: 22 }}>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 11.5,
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: "#38BDF8",
                  marginBottom: 6,
                }}
              >
                <ShieldCheck size={14} />
                <span>Executive Access</span>
              </div>
              <h2 style={{ fontSize: 22, fontWeight: 800, color: "#FFFFFF", letterSpacing: "-0.015em" }}>
                Masuk ke Sistem
              </h2>
              <p style={{ fontSize: 13, color: "#CBD5E1", marginTop: 4, lineHeight: 1.5 }}>
                Gunakan akun sesuai hak akses (Admin, Operator, atau Viewer).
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
                      color: "#94A3B8",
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
                      color: "#94A3B8",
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
                <span>{loading ? "Memverifikasi..." : "Masuk Command Center"}</span>
              </button>
            </form>

            <div className="demo-accounts" style={{ borderTopColor: "rgba(255, 255, 255, 0.14)" }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#CBD5E1" }}>
                Akun Bawaan (klik untuk isi cepat):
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
              <div style={{ fontSize: 11.5, color: "#94A3B8", marginTop: 10, lineHeight: 1.5 }}>
                <strong style={{ color: "#E2E8F0" }}>Admin</strong>: full akses •{" "}
                <strong style={{ color: "#E2E8F0" }}>Operator</strong>: input/edit kapal •{" "}
                <strong style={{ color: "#E2E8F0" }}>Viewer</strong>: lihat laporan &amp; export
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
