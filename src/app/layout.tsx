import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "RENDAL Vessel Ops — Sistem Operasional Rencana & Realisasi Kapal",
  description:
    "Aplikasi web terintegrasi untuk Rapat Koordinasi Rencana Sandar, Realisasi Penyandaran, Log Kegiatan Kapal, KPI (BT, ET, NOT+IT, USH, BOR), Rekap Pelayaran, Grafik Analitik, dan Export Excel dinamis.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
