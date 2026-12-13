"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Download,
  Edit3,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Image as ImageIcon,
  LayoutList,
  MapPin,
  Paperclip,
  Plus,
  Printer,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import AppShell, { useAppContext } from "@/components/AppShell";
import { apiFetch } from "@/lib/client-auth";
import type { MonthlyReportPayload } from "@/lib/reports";
import {
  DEFAULT_IKT_ATTENDEES,
  MAJOR_LINE_GROUPS,
  MONTH_NAMES_ID,
  MeetingMinutesInput,
  MeetingMinutesRecord,
  MeetingSection,
  NearMissRecord,
} from "@/lib/types";

const DAYS_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

function formatIndonesianDayDate(iso: string): string {
  if (!iso) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(y, mo - 1, d);
  const dayName = DAYS_ID[dt.getDay()] || "";
  const monthName = MONTH_NAMES_ID[mo - 1] || String(mo);
  return `${dayName}, ${String(d).padStart(2, "0")} ${monthName} ${y}`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

function escHtml(s: string): string {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function letterLabel(idx: number): string {
  const letters = "abcdefghijklmnopqrstuvwxyz";
  return letters[idx] || String(idx + 1);
}

function defaultCompanyForLine(line: string): string {
  const map: Record<string, string> = {
    "NYK LINE": "NYK Line Indonesia",
    "K LINE": "K-Line Indonesia",
    "M O L": "MOL Indonesia",
    "E C L": "Eastern Car Liner (ECL)",
    GLOVIS: "Hyundai Glovis Indonesia",
    "W W O": "Wallenius Wilhelmsen Ocean (WWO)",
    OTHERS: "Shipping Line Partner",
  };
  return map[line] || line;
}

function buildWordHtmlDocument(m: MeetingMinutesRecord, logoUrl: string): string {
  const headerTable = (pageLabel: string) => `
    <table style="width:100%;border-collapse:collapse;margin-bottom:14px;font-family:Calibri,Arial,sans-serif;">
      <tr>
        <td colspan="3" style="border:1px solid #0f172a;text-align:center;font-weight:bold;font-size:13pt;padding:5px;background:#ffffff;">SUMMARY MEETING</td>
      </tr>
      <tr>
        <td style="border:1px solid #0f172a;width:28%;text-align:center;padding:8px;">
          <img src="${logoUrl}" style="height:36px;" alt="Pelindo Multi Terminal IPCC" />
        </td>
        <td style="border:1px solid #0f172a;width:52%;text-align:center;font-weight:bold;font-size:11.5pt;padding:8px;">
          ${escHtml(m.title)}
        </td>
        <td style="border:1px solid #0f172a;width:20%;text-align:center;font-size:10pt;padding:8px;">
          ${escHtml(pageLabel)}
        </td>
      </tr>
    </table>
  `;

  const hasDocs = (m.doc_photos || []).length > 0;
  const hasAtt = (m.attachment_photos || []).length > 0;
  const totalPages = 1 + (hasDocs ? 1 : 0) + (hasAtt ? 1 : 0);

  const attendeesRows = (m.attendees || [])
    .map(
      (a, idx) => `
      <tr>
        <td style="border:1px solid #0f172a;text-align:center;padding:4px 6px;">${idx + 1}</td>
        <td style="border:1px solid #0f172a;padding:4px 8px;">${escHtml(a.nama)}</td>
        <td style="border:1px solid #0f172a;padding:4px 8px;">${escHtml(a.perwakilan)}</td>
        <td style="border:1px solid #0f172a;padding:4px 8px;">${escHtml(a.jabatan)}</td>
      </tr>`
    )
    .join("");

  const sectionsHtml = (m.sections || [])
    .map(
      (sec, sIdx) => `
      <div style="margin-bottom:12px;">
        <div style="font-weight:bold;font-size:10.5pt;margin-bottom:4px;">${sIdx + 1}. ${escHtml(sec.title)}</div>
        ${(sec.items || [])
          .map(
            (it, iIdx) => `
          <div style="margin-left:22px;margin-bottom:5px;font-size:10pt;line-height:1.45;">
            <span>${letterLabel(iIdx)}. </span>
            ${it.heading ? `<strong>${escHtml(it.heading)}:</strong> ` : ""}
            <span>${escHtml(it.body)}</span>
            ${
              it.pic || it.deadline || it.status
                ? `<div style="font-size:9pt;color:#334155;margin-top:2px;">[PIC: ${escHtml(it.pic || "-")} | Target: ${escHtml(it.deadline || "-")} | Status: ${escHtml(it.status || "OPEN")}]</div>`
                : ""
            }
          </div>`
          )
          .join("")}
      </div>`
    )
    .join("");

  const docsPage = hasDocs
    ? `
      <br clear="all" style="page-break-before:always;" />
      ${headerTable(`Page 2 of ${totalPages}`)}
      <table style="width:100%;border-collapse:collapse;">
        <tr><td style="border:1px solid #0f172a;font-weight:bold;font-size:11pt;padding:6px 10px;">DOKUMENTASI</td></tr>
        <tr>
          <td style="border:1px solid #0f172a;padding:10px;text-align:center;">
            ${(m.doc_photos || [])
              .map(
                (p) =>
                  `<div style="margin-bottom:10px;"><img src="${p.data}" style="max-width:520px;max-height:300px;" />${
                    p.caption ? `<div style="font-size:9pt;color:#475569;margin-top:3px;">${escHtml(p.caption)}</div>` : ""
                  }</div>`
              )
              .join("")}
          </td>
        </tr>
      </table>`
    : "";

  const attPage = hasAtt
    ? `
      <br clear="all" style="page-break-before:always;" />
      ${headerTable(`Page ${totalPages} of ${totalPages}`)}
      <table style="width:100%;border-collapse:collapse;">
        <tr><td style="border:1px solid #0f172a;font-weight:bold;font-size:11pt;padding:6px 10px;">LAMPIRAN</td></tr>
        <tr>
          <td style="border:1px solid #0f172a;padding:10px;text-align:center;">
            ${(m.attachment_photos || [])
              .map(
                (p) =>
                  `<div style="margin-bottom:10px;"><img src="${p.data}" style="max-width:560px;max-height:760px;" />${
                    p.caption ? `<div style="font-size:9pt;color:#475569;margin-top:3px;">${escHtml(p.caption)}</div>` : ""
                  }</div>`
              )
              .join("")}
          </td>
        </tr>
      </table>`
    : "";

  return `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta charset="utf-8" />
      <title>${escHtml(m.title)}</title>
      <style>
        @page { size: A4 portrait; margin: 1.5cm; }
        body { font-family: Calibri, Arial, sans-serif; color: #0f172a; font-size: 10.5pt; }
      </style>
    </head>
    <body>
      ${headerTable(`Page 1 of ${totalPages}`)}
      <table style="width:100%;border-collapse:collapse;margin-bottom:14px;font-size:10pt;">
        <tr>
          <td style="width:28%;vertical-align:top;padding:4px 6px;"><strong>HARI/TANGGAL</strong><br/>${escHtml(m.meeting_day_label || formatIndonesianDayDate(m.meeting_date))}</td>
          <td style="width:16%;vertical-align:top;padding:4px 6px;"><strong>MULAI</strong><br/>${escHtml(m.start_time)}</td>
          <td style="width:16%;vertical-align:top;padding:4px 6px;"><strong>SELESAI</strong><br/>${escHtml(m.end_time)}</td>
          <td style="width:40%;vertical-align:top;padding:4px 6px;"><strong>TEMPAT</strong><br/>${escHtml(m.location)}</td>
        </tr>
      </table>

      <div style="font-weight:bold;font-size:11pt;margin-bottom:6px;">DAFTAR HADIR</div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:9.5pt;">
        <thead>
          <tr style="background:#9bd7f5;">
            <th style="border:1px solid #0f172a;width:7%;padding:5px;">No</th>
            <th style="border:1px solid #0f172a;width:28%;padding:5px;">Nama</th>
            <th style="border:1px solid #0f172a;width:37%;padding:5px;">Perwakilan</th>
            <th style="border:1px solid #0f172a;width:28%;padding:5px;">Jabatan</th>
          </tr>
        </thead>
        <tbody>${attendeesRows}</tbody>
      </table>

      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
        <tr>
          <td style="border:1px solid #0f172a;font-weight:bold;font-size:11pt;padding:6px 10px;text-decoration:underline;">PEMBAHASAN</td>
        </tr>
        <tr>
          <td style="border:1px solid #0f172a;text-align:center;padding:12px 10px;font-size:11pt;">
            ${escHtml(m.discussion_topic || m.title)}
          </td>
        </tr>
        <tr>
          <td style="border:1px solid #0f172a;font-weight:bold;font-size:11pt;padding:6px 10px;text-decoration:underline;">SUMMARY MEETING</td>
        </tr>
        <tr>
          <td style="border:1px solid #0f172a;padding:12px 14px;">
            ${sectionsHtml}
          </td>
        </tr>
      </table>

      ${docsPage}
      ${attPage}
    </body>
    </html>
  `;
}

function NotulensiContent() {
  const { year, month, canEditVessels } = useAppContext();
  const [items, setItems] = useState<MeetingMinutesRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [lineFilter, setLineFilter] = useState("ALL");
  const [yearFilter, setYearFilter] = useState<number | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"folders" | "list">("folders");
  const [openFolderKey, setOpenFolderKey] = useState<string | null>(null);
  const [toast, setToast] = useState("");

  const [editing, setEditing] = useState<(MeetingMinutesInput & { id?: number }) | null>(null);
  const [printView, setPrintView] = useState<MeetingMinutesRecord | null>(null);
  const [syncBusy, setSyncBusy] = useState<"" | "ops" | "nm">("");
  const [saving, setSaving] = useState(false);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4500);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const q = yearFilter === "ALL" ? "year=all&month=all" : `year=${yearFilter}&month=all`;
      const res = await apiFetch(`/api/meetings?${q}`);
      if (res.ok) {
        const d = await res.json();
        setItems(d.items || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yearFilter]);

  const openNewMeeting = (targetYear?: number, targetMonth?: number) => {
    const revYear = targetYear ?? year;
    const revMonth = targetMonth ?? month;
    const revMonthLabel = MONTH_NAMES_ID[revMonth - 1] || String(revMonth);
    const nextMonthIdx = revMonth % 12;
    const nextMonthYear = revMonth === 12 ? revYear + 1 : revYear;
    const nextMonthLabel = MONTH_NAMES_ID[nextMonthIdx];
    const defaultMeetingDate = `${nextMonthYear}-${String(nextMonthIdx + 1).padStart(2, "0")}-09`;
    const defLine = lineFilter !== "ALL" ? lineFilter : "NYK LINE";
    const defComp = defaultCompanyForLine(defLine);
    const defTitle = `Shipping Line Performance Review ${defComp} for ${revMonthLabel} ${revYear}`;

    setEditing({
      review_year: revYear,
      review_month: revMonth,
      shipping_line: defLine,
      company_name: defComp,
      title: defTitle,
      meeting_date: defaultMeetingDate,
      meeting_day_label: formatIndonesianDayDate(defaultMeetingDate),
      start_time: "14:00 WIB",
      end_time: "16:00 WIB",
      location: "Limousin Meeting Room, Branch Jakarta",
      discussion_topic: defTitle,
      status: "DRAFT",
      attendees: [
        ...DEFAULT_IKT_ATTENDEES.map((a) => ({ ...a })),
        { nama: "", perwakilan: `PT ${defComp}`, jabatan: "Operasional" },
      ],
      sections: [
        {
          title: `Evaluasi Kinerja Operasional (${revMonthLabel} ${revYear})`,
          kind: "eval",
          items: [
            { heading: "Aktivitas Kapal dan BOR", body: 'Klik tombol "Tarik Otomatis Kinerja Operasional" di atas untuk mengisi otomatis dari realisasi kapal.' },
            { heading: "Ketepatan Waktu (Punctuality)", body: "" },
            { heading: "Trafik & Market Share", body: "" },
            { heading: "Loading Rate (USH) & ETBT", body: "" },
            { heading: "Realisasi YOR", body: "" },
          ],
        },
        {
          title: `Proyeksi & Mitigasi Operasional ${nextMonthLabel} ${nextMonthYear}`,
          kind: "projection",
          items: [
            { heading: "Proyeksi Kargo & YOR", body: "" },
            { heading: "Mitigasi Lapangan & Operasional", body: "" },
          ],
        },
        {
          title: "Temuan Lapangan (Findings) & Kondisi Fasilitas",
          kind: "findings",
          items: [
            { heading: "Temuan Operasional / HSSE", body: 'Klik tombol "Tarik Otomatis Near-Miss" di atas untuk menarik temuan dari menu Near-Miss.' },
          ],
        },
        {
          title: "Evaluasi Koordinasi Stevedoring vs Cargodoring",
          kind: "coordination",
          items: [
            { heading: "Koordinasi PBM & Pelayaran", body: "" },
          ],
        },
        {
          title: "Rencana Tindak Lanjut (Action Items)",
          kind: "action",
          items: [
            { heading: "Tindak Lanjut Utama", body: "", pic: "Tim Operasi & RENDAL PT IKT Tbk", deadline: defaultMeetingDate, status: "OPEN" },
          ],
        },
      ],
      doc_photos: [],
      attachment_photos: [],
    });
  };

  // 1-CLICK AUTO-PULL SECTION 1 FROM LIVE VESSEL REALIZATION DATA
  const handleAutoPullOps = async () => {
    if (!editing) return;
    setSyncBusy("ops");
    try {
      const res = await apiFetch(
        `/api/reports/summary?year=${editing.review_year}&month=${editing.review_month}`
      );
      if (!res.ok) throw new Error("Gagal mengambil data realisasi kapal.");
      const report = (await res.json()) as MonthlyReportPayload;
      const revMonthLabel = MONTH_NAMES_ID[editing.review_month - 1] || String(editing.review_month);
      const grp = report.pelayaran.find(
        (p) => p.group.toUpperCase() === editing.shipping_line.toUpperCase()
      );
      const borPct = Math.round((report.summary_totals.total_bor || 0) * 100);
      const otherLinesText = report.pelayaran
        .filter((p) => p.group.toUpperCase() !== editing.shipping_line.toUpperCase() && p.totals.count > 0)
        .map((p) => `${p.group.replace(/\s+/g, " ")} (${p.totals.count})`)
        .join(", ");

      const lineCalls = grp?.totals.count || 0;
      const lineVessels = grp?.vessels || [];
      const onSch = lineVessels.filter(
        (v) => v.status_sandar === "ON SCHEDULE" || v.status_sandar === "LEBIH CEPAT"
      ).length;
      const delayedVessels = lineVessels.filter((v) => v.status_sandar.toUpperCase().includes("DELAY"));
      const delayText = delayedVessels.length
        ? delayedVessels
            .map(
              (v) =>
                `${v.vessel_name} (${v.voyage}) mengalami ${v.status_sandar} (ETA ${v.eta_date} ${v.eta_time} → ATA ${v.ata_date} ${v.ata_time})`
            )
            .join("; ")
        : "seluruh kapal sandar tepat waktu tanpa keterlambatan";

      const lineGrand = grp?.totals.grand_total || 0;
      const totalIktGrand = report.summary_totals.grand_total || 0;
      const sharePct = totalIktGrand > 0 ? Math.round((lineGrand / totalIktGrand) * 100) : 0;
      const topLoad = [...lineVessels].sort((a, b) => b.kpi.act_load_total - a.kpi.act_load_total)[0];
      const topDisc = [...lineVessels].sort((a, b) => b.kpi.act_disc_total - a.kpi.act_disc_total)[0];

      const avgUsh = grp?.averages.avg_ush || 0;
      const avgEtBtPct = Math.round((grp?.averages.avg_et_bt || 0) * 100);
      const ksopUsh = grp?.ksop_target || 140;
      const lowUshList = lineVessels
        .filter((v) => v.kpi.ush < ksopUsh)
        .map((v) => `${v.vessel_name} (${Math.round(v.kpi.ush)} USH${v.kpi.tot_maffi > 0 ? `, MAFFI ${v.kpi.tot_maffi} unit` : ""})`)
        .join("; ");

      const evalSection: MeetingSection = {
        title: `Evaluasi Kinerja Operasional (${revMonthLabel} ${editing.review_year})`,
        kind: "eval",
        items: [
          {
            heading: "Aktivitas Kapal dan BOR",
            body: `Capaian ${revMonthLabel} ${editing.review_year} Total ${report.summary_totals.count} kapal di IKT (${editing.shipping_line}: ${lineCalls} kapal), BOR di angka ${borPct}% (standar KSOP 70%). Kapal pelayaran lain: ${otherLinesText || "-"}.`,
          },
          {
            heading: "Ketepatan Waktu (Punctuality)",
            body: `Capaian ${revMonthLabel} ${editing.review_year} ${onSch} dari ${lineCalls} kapal ${editing.shipping_line} on schedule; ${delayText}.`,
          },
          {
            heading: "Trafik & Market Share",
            body: `Capaian ${revMonthLabel} ${editing.review_year} ${lineGrand.toLocaleString("id-ID")} unit (~${sharePct}% dari total ${totalIktGrand.toLocaleString("id-ID")} unit IKT).${
              topLoad ? ` Muatan tertinggi: ${topLoad.vessel_name} (${topLoad.kpi.act_load_total.toLocaleString("id-ID")} unit).` : ""
            }${
              topDisc && topDisc.kpi.act_disc_total > 0
                ? ` Bongkaran tertinggi: ${topDisc.vessel_name} (${topDisc.kpi.act_disc_total.toLocaleString("id-ID")} unit).`
                : ""
            }`,
          },
          {
            heading: "Loading Rate (USH) & ETBT",
            body: `Capaian ${revMonthLabel} ${editing.review_year} rata-rata USH ${avgUsh.toFixed(1)} unit/jam (target KSOP ${ksopUsh}) dan rata-rata ET/BT ${avgEtBtPct}% (target KSOP 70%).${
              lowUshList ? ` Kapal di bawah standar USH: ${lowUshList}.` : " Seluruh kapal melampaui target USH KSOP."
            }`,
          },
          {
            heading: "Realisasi YOR",
            body: `Realisasi volume bongkar muat ${revMonthLabel} ${editing.review_year} sebesar ${totalIktGrand.toLocaleString("id-ID")} unit (standar YOR KSOP 65%) berjalan terkendali tanpa menghambat jadwal keberangkatan kapal.`,
          },
        ],
      };

      const nextSections = [...editing.sections];
      const idx = nextSections.findIndex((s) => s.kind === "eval");
      if (idx >= 0) nextSections[idx] = evalSection;
      else nextSections.unshift(evalSection);

      setEditing({ ...editing, sections: nextSections });
      showNotice(
        `Berhasil menarik otomatis kinerja ${editing.shipping_line} (${lineCalls} kapal, ${lineGrand.toLocaleString("id-ID")} unit) dari data ${revMonthLabel} ${editing.review_year}!`
      );
    } catch (e) {
      alert(e instanceof Error ? e.message : "Gagal menarik data realisasi kapal.");
    } finally {
      setSyncBusy("");
    }
  };

  // 1-CLICK AUTO-PULL SECTION 3 FROM LIVE NEAR-MISS DATA
  const handleAutoPullNearMiss = async () => {
    if (!editing) return;
    setSyncBusy("nm");
    try {
      const res = await apiFetch(
        `/api/nearmiss?year=${editing.review_year}&month=${editing.review_month}`
      );
      if (!res.ok) throw new Error("Gagal mengambil data Near-Miss.");
      const d = (await res.json()) as { items: NearMissRecord[] };
      const all = d.items || [];
      const lineMatched = all.filter(
        (n) => n.shipping_line.toUpperCase() === editing.shipping_line.toUpperCase()
      );
      const chosen = lineMatched.length > 0 ? lineMatched : all;
      if (!chosen.length) {
        alert(
          `Belum ada laporan Near-Miss pada ${MONTH_NAMES_ID[editing.review_month - 1]} ${editing.review_year}.`
        );
        return;
      }

      const pulledItems = chosen.map((n) => ({
        heading: `${n.category} — ${n.vessel_name} (${n.code})`,
        body: `${n.description}${
          n.corrective_action
            ? ` | Tindak lanjut PT IKT (${n.status}): ${n.corrective_action}`
            : ` | Status PT IKT: ${n.status} (Tahap ${n.followup_stage}/5)`
        }${n.constraint_note ? ` | Kendala: ${n.constraint_note}` : ""}`,
      }));

      const nextSections = [...editing.sections];
      const idx = nextSections.findIndex((s) => s.kind === "findings");
      if (idx >= 0) {
        nextSections[idx] = { ...nextSections[idx], items: pulledItems };
      } else {
        nextSections.push({
          title: "Temuan Lapangan (Findings) & Kondisi Fasilitas",
          kind: "findings",
          items: pulledItems,
        });
      }
      setEditing({ ...editing, sections: nextSections });
      showNotice(
        `Berhasil menarik ${pulledItems.length} temuan Near-Miss ke Bagian Temuan Lapangan!`
      );
    } catch (e) {
      alert(e instanceof Error ? e.message : "Gagal menarik data Near-Miss.");
    } finally {
      setSyncBusy("");
    }
  };

  // 1-CLICK ESCALATE ACTION ITEM TO NEAR-MISS MODULE
  const handleSendActionToNearMiss = async (heading: string, body: string, pic?: string, deadline?: string) => {
    if (!editing) return;
    if (!confirm(`Kirim tindak lanjut "${heading}" sebagai laporan baru di menu Near-Miss & HSSE?`)) return;
    const res = await apiFetch("/api/nearmiss", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        period_year: editing.review_year,
        period_month: editing.review_month,
        code: "",
        vessel_name: `RAPAT ${editing.shipping_line}`,
        voyage: `${MONTH_NAMES_ID[editing.review_month - 1].slice(0, 3).toUpperCase()}-${editing.review_year}`,
        shipping_line: editing.shipping_line,
        period_text: editing.meeting_day_label || editing.meeting_date,
        reported_date: editing.meeting_date || new Date().toISOString().slice(0, 10),
        ld_area: "Yard / Terminal",
        category: "Operational",
        by_whom: "IKT",
        found_by: `Notulensi Rapat ${editing.company_name}`,
        description: `[Action Item Rapat] ${heading}: ${body}`,
        comment: `Hasil pembahasan ${editing.title}`,
        status: "OPEN",
        followup_stage: 2,
        constraint_note: "",
        ikt_division: "Divisi Operasi & HSSE PT IKT Tbk",
        ikt_pic: pic || "Tim HSSE & RENDAL PT IKT Tbk",
        sla_date: deadline || "",
        closed_date: "",
        report_no: "",
        root_cause: "",
        corrective_action: body,
        preventive_action: "",
        before_photo: "",
        after_photo: "",
        timeline: [
          {
            dt: `${editing.meeting_date || new Date().toISOString().slice(0, 10)} ${editing.start_time.slice(0, 5) || "14:00"}`,
            actor: "Notulensi Rapat Bulanan",
            status: "OPEN",
            note: `Ditambahkan otomatis dari Rencana Tindak Lanjut rapat: ${heading}`,
          },
        ],
      }),
    });
    if (res.ok) {
      showNotice(`Action Item "${heading}" berhasil dikirim ke menu Near-Miss & HSSE!`);
    } else {
      alert("Gagal mengirim ke menu Near-Miss.");
    }
  };

  const handleSave = async () => {
    if (!editing) return;
    if (!editing.title.trim()) {
      alert("Judul rapat wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      const isUpdate = Boolean(editing.id);
      const res = await apiFetch(isUpdate ? `/api/meetings/${editing.id}` : "/api/meetings", {
        method: isUpdate ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "Gagal menyimpan notulensi rapat.");
        return;
      }
      setEditing(null);
      showNotice("Notulensi rapat berhasil disimpan ke database!");
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Hapus notulensi rapat ini secara permanen?")) return;
    const res = await apiFetch(`/api/meetings/${id}`, { method: "DELETE" });
    if (res.ok) {
      if (printView?.id === id) setPrintView(null);
      showNotice("Notulensi rapat dihapus.");
      await loadData();
    }
  };

  const handleExportWord = (m: MeetingMinutesRecord) => {
    const logoUrl = `${window.location.origin}/images/pelindo-ipcc-logo.png`;
    const html = buildWordHtmlDocument(m, logoUrl);
    const blob = new Blob(["\ufeff", html], { type: "application/msword;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = `Summary_Meeting_${m.company_name.replace(/[^a-zA-Z0-9]+/g, "_")}_${m.meeting_date || m.review_year}.doc`;
    a.href = url;
    a.download = safeName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    showNotice(`File Word "${safeName}" berhasil diunduh!`);
  };

  const q = search.trim().toLowerCase();
  const filtered = items.filter((m) => {
    if (lineFilter !== "ALL" && m.shipping_line !== lineFilter) return false;
    if (q) {
      const hay = [
        m.title,
        m.company_name,
        m.shipping_line,
        m.location,
        m.meeting_day_label,
        m.discussion_topic,
        ...m.attendees.map((a) => `${a.nama} ${a.perwakilan}`),
        ...m.sections.flatMap((s) => [s.title, ...s.items.map((i) => `${i.heading} ${i.body}`)]),
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const allActions = items.flatMap((m) =>
    m.sections.filter((s) => s.kind === "action").flatMap((s) => s.items)
  );
  const doneActions = allActions.filter((a) => a.status === "DONE").length;
  const openActions = allActions.length - doneActions;
  const uniqueLines = new Set(items.map((m) => m.shipping_line)).size;

  const updateSection = (sIdx: number, patch: Partial<MeetingSection>) => {
    if (!editing) return;
    const next = [...editing.sections];
    next[sIdx] = { ...next[sIdx], ...patch };
    setEditing({ ...editing, sections: next });
  };

  const updateSubItem = (
    sIdx: number,
    iIdx: number,
    patch: Partial<MeetingSection["items"][number]>
  ) => {
    if (!editing) return;
    const next = [...editing.sections];
    const itemsCopy = [...next[sIdx].items];
    itemsCopy[iIdx] = { ...itemsCopy[iIdx], ...patch };
    next[sIdx] = { ...next[sIdx], items: itemsCopy };
    setEditing({ ...editing, sections: next });
  };

  const addSubItem = (sIdx: number) => {
    if (!editing) return;
    const next = [...editing.sections];
    const isAction = next[sIdx].kind === "action";
    next[sIdx] = {
      ...next[sIdx],
      items: [
        ...next[sIdx].items,
        isAction
          ? { heading: "", body: "", pic: "Tim PT IKT Tbk", deadline: editing.meeting_date, status: "OPEN" }
          : { heading: "", body: "" },
      ],
    };
    setEditing({ ...editing, sections: next });
  };

  const removeSubItem = (sIdx: number, iIdx: number) => {
    if (!editing) return;
    const next = [...editing.sections];
    next[sIdx] = {
      ...next[sIdx],
      items: next[sIdx].items.filter((_, idx) => idx !== iIdx),
    };
    setEditing({ ...editing, sections: next });
  };

  // Group filtered meeting minutes into Monthly Archive Folders (sorted newest month first)
  const folderMap = new Map<
    string,
    {
      key: string;
      year: number;
      month: number;
      monthName: string;
      shortMonth: string;
      docs: MeetingMinutesRecord[];
    }
  >();
  filtered.forEach((m) => {
    const ry = m.review_year || year;
    const rm = m.review_month || 1;
    const key = `${ry}-${String(rm).padStart(2, "0")}`;
    const existing = folderMap.get(key);
    if (existing) {
      existing.docs.push(m);
    } else {
      const mName = MONTH_NAMES_ID[rm - 1] || String(rm);
      folderMap.set(key, {
        key,
        year: ry,
        month: rm,
        monthName: mName,
        shortMonth: mName.slice(0, 3).toUpperCase(),
        docs: [m],
      });
    }
  });
  const monthlyFolders = Array.from(folderMap.values()).sort((a, b) =>
    b.year !== a.year ? b.year - a.year : b.month - a.month
  );
  const activeFolder = openFolderKey
    ? monthlyFolders.find((f) => f.key === openFolderKey) || null
    : null;

  const renderMeetingSheet = (m: MeetingMinutesRecord, sheetIdx: number) => {
    const revLabel = `${MONTH_NAMES_ID[(m.review_month || 1) - 1] || m.review_month} ${m.review_year}`;
    const actionSec = m.sections.find((s) => s.kind === "action");
    const actTotal = actionSec?.items.length || 0;
    const actDone = actionSec?.items.filter((i) => i.status === "DONE").length || 0;
    return (
      <div key={m.id} className="archive-doc-sheet">
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 14, flexWrap: "wrap" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0, flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span
                  className="mono"
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    padding: "2px 8px",
                    borderRadius: 6,
                    background: "var(--accent-soft)",
                    color: "var(--accent)",
                  }}
                >
                  DOK #{String(sheetIdx + 1).padStart(2, "0")}
                </span>
                <span className="badge badge-info">Pembahasan: {revLabel}</span>
                <span className="badge badge-neutral">{m.shipping_line}</span>
                <span className={`badge ${m.status === "FINAL" ? "badge-success" : "badge-warning"}`}>
                  {m.status === "FINAL" ? "● FINAL" : "● DRAFT"}
                </span>
              </div>
              <h2 style={{ fontSize: 16.5, fontWeight: 800, color: "var(--text-primary)", margin: 0 }}>
                {m.title}
              </h2>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 14, fontSize: 12.5, color: "var(--text-secondary)" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <Calendar size={14} /> {m.meeting_day_label || formatIndonesianDayDate(m.meeting_date)} ({m.start_time} – {m.end_time})
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <MapPin size={14} /> {m.location}
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <Users size={14} /> {m.attendees.length} Peserta
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <ImageIcon size={14} /> {m.doc_photos.length} Foto
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <Paperclip size={14} /> {m.attachment_photos.length} Lampiran
                </span>
              </div>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setPrintView(m)}>
                <Printer size={14} /> Lihat &amp; Cetak PDF Resmi
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => handleExportWord(m)}>
                <Download size={14} /> Export Word (.doc)
              </button>
              {canEditVessels && (
                <>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() =>
                      setEditing({
                        ...m,
                        attendees: m.attendees.map((a) => ({ ...a })),
                        sections: m.sections.map((s) => ({
                          ...s,
                          items: s.items.map((it) => ({ ...it })),
                        })),
                        doc_photos: m.doc_photos.map((p) => ({ ...p })),
                        attachment_photos: m.attachment_photos.map((p) => ({ ...p })),
                      })
                    }
                  >
                    <Edit3 size={14} /> Edit
                  </button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(m.id)}>
                    <Trash2 size={14} />
                  </button>
                </>
              )}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              paddingTop: 10,
              borderTop: "1px solid var(--border)",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {m.sections.map((s, idx) => (
                <span
                  key={idx}
                  style={{
                    fontSize: 11.5,
                    padding: "3px 9px",
                    borderRadius: 7,
                    background: "var(--bg-surface)",
                    border: "1px solid var(--border)",
                    color: "var(--text-secondary)",
                  }}
                >
                  <strong>{idx + 1}.</strong> {s.title} ({s.items.length})
                </span>
              ))}
            </div>
            {actTotal > 0 && (
              <span className="badge badge-info mono">
                Action Items: {actDone}/{actTotal} Tuntas
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ maxWidth: 1480, margin: "0 auto" }}>
      <div className={printView ? "no-print" : undefined}>
        <div className="page-header">
          <div>
            <h1>Arsip Notulensi Rapat (Summary Meeting)</h1>
            <p>
              Rak arsip map bulanan dokumentasi resmi rapat evaluasi pelayaran PT Indonesia Kendaraan Terminal Tbk — klik setiap map bulan untuk membuka dokumen notulensi di dalamnya.
            </p>
          </div>
          {canEditVessels && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => openNewMeeting(activeFolder?.year, activeFolder?.month)}
            >
              <Plus size={16} />
              <span>{activeFolder ? `Tambah Notulensi ${activeFolder.monthName}` : "Buat Notulensi Baru"}</span>
            </button>
          )}
        </div>

        {toast && (
          <div
            className="card"
            style={{
              padding: "10px 16px",
              marginBottom: 14,
              borderColor: "#10B981",
              background: "rgba(16,185,129,0.12)",
              fontWeight: 700,
              fontSize: 13,
            }}
          >
            ✓ {toast}
          </div>
        )}

        {/* KPI SUMMARY STRIP */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14, marginBottom: 18 }}>
          <div className="kpi-card">
            <div className="kpi-label">Total Map Bulanan</div>
            <div className="kpi-value mono">{monthlyFolders.length}</div>
            <div className="kpi-sub">{items.length} dokumen notulensi tersimpan</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Pelayaran Terdokumentasi</div>
            <div className="kpi-value mono">{uniqueLines}</div>
            <div className="kpi-sub">Evaluasi Shipping Line bulanan</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Action Items Aktif</div>
            <div className="kpi-value mono" style={{ color: openActions > 0 ? "var(--warning)" : "var(--success)" }}>
              {openActions}
            </div>
            <div className="kpi-sub">Menunggu / sedang ditindaklanjuti</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Action Items Tuntas</div>
            <div className="kpi-value mono" style={{ color: "var(--success)" }}>
              {doneActions} / {allActions.length}
            </div>
            <div className="kpi-sub">Rencana tindak lanjut rapat</div>
          </div>
        </div>

        {/* FILTER, VIEW MODE & SEARCH BAR */}
        <div className="card" style={{ marginBottom: 18 }}>
          <div
            className="card-body"
            style={{
              padding: "12px 16px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              {/* View Switcher: Rak Map Bulanan vs Semua Daftar */}
              <div
                style={{
                  display: "inline-flex",
                  padding: 3,
                  borderRadius: 10,
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border)",
                  gap: 3,
                }}
              >
                <button
                  type="button"
                  onClick={() => setViewMode("folders")}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 11px",
                    borderRadius: 7,
                    border: "none",
                    cursor: "pointer",
                    fontSize: 12,
                    fontWeight: 700,
                    background: viewMode === "folders" ? "var(--accent)" : "transparent",
                    color: viewMode === "folders" ? "#ffffff" : "var(--text-secondary)",
                  }}
                >
                  <Folder size={14} /> Rak Map Bulanan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewMode("list");
                    setOpenFolderKey(null);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 11px",
                    borderRadius: 7,
                    border: "none",
                    cursor: "pointer",
                    fontSize: 12,
                    fontWeight: 700,
                    background: viewMode === "list" ? "var(--accent)" : "transparent",
                    color: viewMode === "list" ? "#ffffff" : "var(--text-secondary)",
                  }}
                >
                  <LayoutList size={14} /> Semua Daftar
                </button>
              </div>

              <select
                className="select"
                style={{ width: "auto" }}
                value={yearFilter}
                onChange={(e) => {
                  setYearFilter(e.target.value === "ALL" ? "ALL" : Number(e.target.value));
                  setOpenFolderKey(null);
                }}
              >
                <option value="ALL">Semua Tahun</option>
                {[2025, 2026, 2027, 2028].map((y) => (
                  <option key={y} value={y}>
                    Pembahasan {y}
                  </option>
                ))}
              </select>
              <select
                className="select"
                style={{ width: "auto" }}
                value={lineFilter}
                onChange={(e) => setLineFilter(e.target.value)}
              >
                <option value="ALL">Semua Pelayaran</option>
                {MAJOR_LINE_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ position: "relative", minWidth: 260 }}>
              <Search
                size={14}
                style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", opacity: 0.65 }}
              />
              <input
                className="input"
                style={{ paddingLeft: 32 }}
                placeholder="Cari judul rapat, peserta, atau pembahasan..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* ARCHIVE FOLDER CABINET OR OPENED FOLDER OR FLAT LIST */}
        {loading ? (
          <div className="card">
            <div className="card-body" style={{ textAlign: "center", padding: 40, color: "var(--text-muted)" }}>
              Memuat rak arsip notulensi rapat...
            </div>
          </div>
        ) : !filtered.length ? (
          <div className="card">
            <div className="card-body" style={{ textAlign: "center", padding: 48 }}>
              <Folder size={40} style={{ opacity: 0.35, marginBottom: 10 }} />
              <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-primary)" }}>
                Belum ada map arsip notulensi pada filter ini
              </div>
              <p style={{ color: "var(--text-muted)", marginTop: 6, marginBottom: 16 }}>
                Buat notulensi rapat bulanan baru — sistem otomatis mengelompokkannya ke dalam map arsip per bulan.
              </p>
              {canEditVessels && (
                <button type="button" className="btn btn-primary" onClick={() => openNewMeeting()}>
                  <Plus size={15} /> Buat Notulensi Baru
                </button>
              )}
            </div>
          </div>
        ) : viewMode === "list" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {filtered.map((m, idx) => renderMeetingSheet(m, idx))}
          </div>
        ) : activeFolder ? (
          /* OPENED ARCHIVE FOLDER INTERIOR */
          <div className="archive-open-shell">
            <div className="archive-open-header">
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setOpenFolderKey(null)}
                >
                  <ArrowLeft size={14} /> Kembali ke Rak Map
                </button>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      background: "var(--accent-soft)",
                      color: "var(--accent)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <FolderOpen size={20} />
                  </div>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 900, color: "var(--text-primary)" }}>
                      Map Arsip — {activeFolder.monthName} {activeFolder.year}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                      Berisi <strong className="mono">{activeFolder.docs.length}</strong> dokumen notulensi rapat evaluasi pelayaran
                    </div>
                  </div>
                </div>
              </div>

              {canEditVessels && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openNewMeeting(activeFolder.year, activeFolder.month)}
                >
                  <Plus size={14} /> Tambah Notulensi ke Map {activeFolder.monthName}
                </button>
              )}
            </div>

            <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
              {activeFolder.docs.map((m, idx) => renderMeetingSheet(m, idx))}
            </div>
          </div>
        ) : (
          /* MONTHLY ARCHIVE FOLDER SHELF (RAK ARSIP MAP BULANAN) */
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, padding: "0 2px" }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 6 }}>
                <Folder size={15} />
                <span>Rak Arsip Map Bulanan ({monthlyFolders.length} Map • Klik map untuk membuka isinya)</span>
              </div>
            </div>

            <div className="archive-shelf-grid">
              {monthlyFolders.map((folder) => {
                const lines = Array.from(new Set(folder.docs.map((d) => d.shipping_line)));
                const finalCount = folder.docs.filter((d) => d.status === "FINAL").length;
                const folderActions = folder.docs.flatMap((d) =>
                  d.sections.filter((s) => s.kind === "action").flatMap((s) => s.items)
                );
                const folderDone = folderActions.filter((a) => a.status === "DONE").length;
                const donePct = folderActions.length ? Math.round((folderDone / folderActions.length) * 100) : 100;
                const latestTitle = folder.docs[0]?.title || "";

                return (
                  <button
                    key={folder.key}
                    type="button"
                    className="archive-folder-card"
                    onClick={() => setOpenFolderKey(folder.key)}
                  >
                    <div className="archive-folder-back">
                      {/* Folder Index Tab */}
                      <div className="archive-folder-tab">
                        <Folder size={11} />
                        <span>ARSIP • {folder.shortMonth} {folder.year}</span>
                      </div>

                      {/* Peeking Document Sheets Inside Folder */}
                      <div className="archive-folder-sheets" aria-hidden="true">
                        <div className="archive-sheet-peek s2" />
                        <div className="archive-sheet-peek s1">
                          <div style={{ height: 3, width: "55%", borderRadius: 2, background: "#94a3b8", opacity: 0.65 }} />
                          <div style={{ height: 2.5, width: "80%", borderRadius: 2, background: "#cbd5e1", marginTop: 4 }} />
                        </div>
                      </div>

                      {/* Front Executive Folder Cover */}
                      <div className="archive-folder-front">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                          <div>
                            <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "0.7px", opacity: 0.72, textTransform: "uppercase" }}>
                              MAP NOTULENSI RAPAT
                            </div>
                            <div style={{ fontSize: 20, fontWeight: 900, lineHeight: 1.2, marginTop: 3 }}>
                              {folder.monthName} {folder.year}
                            </div>
                          </div>
                          <span
                            className="mono"
                            style={{
                              padding: "4px 9px",
                              borderRadius: 999,
                              fontSize: 11.5,
                              fontWeight: 900,
                              background: "rgba(56, 189, 248, 0.22)",
                              border: "1px solid rgba(125, 211, 252, 0.4)",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {folder.docs.length} Dokumen
                          </span>
                        </div>

                        {/* Latest Meeting Preview Line */}
                        <div
                          style={{
                            marginTop: 10,
                            fontSize: 11.5,
                            opacity: 0.85,
                            lineHeight: 1.4,
                            display: "-webkit-box",
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                            minHeight: 32,
                          }}
                        >
                          {latestTitle}
                        </div>

                        {/* Shipping Line Badges inside this Folder */}
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 10 }}>
                          {lines.slice(0, 4).map((ln) => (
                            <span
                              key={ln}
                              style={{
                                fontSize: 10,
                                fontWeight: 800,
                                padding: "2px 7px",
                                borderRadius: 6,
                                background: "rgba(255,255,255,0.14)",
                                border: "1px solid rgba(255,255,255,0.22)",
                              }}
                            >
                              {ln}
                            </span>
                          ))}
                          {lines.length > 4 && (
                            <span style={{ fontSize: 10, fontWeight: 700, opacity: 0.75 }}>
                              +{lines.length - 4} lainnya
                            </span>
                          )}
                        </div>

                        {/* Action Items Mini Progress & Footer */}
                        <div style={{ marginTop: 12, paddingTop: 10, borderTop: "1px solid rgba(255,255,255,0.14)" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, opacity: 0.85, marginBottom: 5 }}>
                            <span>
                              Final: <strong className="mono">{finalCount}/{folder.docs.length}</strong>
                            </span>
                            <span>
                              Action: <strong className="mono">{folderDone}/{folderActions.length}</strong>
                            </span>
                          </div>
                          <div style={{ height: 5, borderRadius: 999, background: "rgba(255,255,255,0.16)", overflow: "hidden" }}>
                            <div
                              style={{
                                width: `${donePct}%`,
                                height: "100%",
                                borderRadius: 999,
                                background: donePct === 100 ? "#10B981" : "#38BDF8",
                              }}
                            />
                          </div>
                          <div
                            style={{
                              marginTop: 10,
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              fontSize: 11.5,
                              fontWeight: 800,
                            }}
                          >
                            <span style={{ opacity: 0.72, fontSize: 10.5 }}>PT IKT Tbk • RENDAL</span>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                              Buka Map <ChevronRight size={14} />
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}

              {/* Quick Create New Folder / Meeting Minute Card */}
              {canEditVessels && (
                <button
                  type="button"
                  className="archive-folder-add"
                  onClick={() => openNewMeeting()}
                >
                  <FolderPlus size={28} />
                  <div style={{ fontSize: 14, fontWeight: 800 }}>Buat Notulensi / Map Baru</div>
                  <div style={{ fontSize: 12, opacity: 0.8, maxWidth: 210 }}>
                    Otomatis masuk ke map arsip sesuai bulan pembahasan rapat.
                  </div>
                </button>
              )}
            </div>
          </div>
        )}

        {/* FULL STRUCTURED MEETING MINUTES EDITOR MODAL */}
        {editing && (
          <div
            className="nx-modal-bg"
            onClick={(e) => {
              if (e.target === e.currentTarget) setEditing(null);
            }}
          >
            <div className="nx-modal-card" style={{ maxWidth: 1080, display: "flex", flexDirection: "column", gap: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--border)", paddingBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800 }}>
                    {editing.id ? "Edit Notulensi Rapat (Summary Meeting)" : "Buat Notulensi Rapat Baru"}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    Struktur sesuai format resmi Pelindo Multi Terminal — IPCC Terminal Kendaraan.
                  </div>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(null)}>
                  <X size={16} />
                </button>
              </div>

              {/* CONNECTED AUTO-PULL BAR */}
              <div
                style={{
                  padding: 12,
                  borderRadius: 12,
                  background: "rgba(56, 189, 248, 0.08)",
                  border: "1px solid rgba(56, 189, 248, 0.35)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 10,
                }}
              >
                <div style={{ fontSize: 12.5 }}>
                  <strong style={{ color: "#38BDF8" }}>⚡ Sinkronisasi Otomatis Data Sistem:</strong>{" "}
                  Tarik angka realisasi kapal &amp; temuan Near-Miss bulan{" "}
                  <strong>
                    {MONTH_NAMES_ID[(editing.review_month || 1) - 1]} {editing.review_year} ({editing.shipping_line})
                  </strong>
                  .
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={syncBusy !== ""}
                    onClick={handleAutoPullOps}
                  >
                    <Sparkles size={14} />
                    <span>{syncBusy === "ops" ? "Menarik Data..." : "Tarik Kinerja Kapal (Bag. 1)"}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={syncBusy !== ""}
                    onClick={handleAutoPullNearMiss}
                  >
                    <Sparkles size={14} />
                    <span>{syncBusy === "nm" ? "Menarik Near-Miss..." : "Tarik Temuan Near-Miss (Bag. 3)"}</span>
                  </button>
                </div>
              </div>

              {/* 1. IDENTITAS & JADWAL RAPAT */}
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ fontSize: 12.5, fontWeight: 800, color: "#38BDF8", textTransform: "uppercase" }}>
                  1. Identitas &amp; Jadwal Rapat
                </div>
                <div className="form-grid-4">
                  <div className="field">
                    <label>Bulan yang Dibahas</label>
                    <select
                      className="select"
                      value={editing.review_month}
                      onChange={(e) => {
                        const nm = Number(e.target.value);
                        const lbl = MONTH_NAMES_ID[nm - 1];
                        const newTitle = `Shipping Line Performance Review ${editing.company_name} for ${lbl} ${editing.review_year}`;
                        setEditing({ ...editing, review_month: nm, title: newTitle, discussion_topic: newTitle });
                      }}
                    >
                      {MONTH_NAMES_ID.map((mName, i) => (
                        <option key={mName} value={i + 1}>
                          {mName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Tahun Pembahasan</label>
                    <select
                      className="select"
                      value={editing.review_year}
                      onChange={(e) => setEditing({ ...editing, review_year: Number(e.target.value) })}
                    >
                      {[2025, 2026, 2027, 2028].map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Shipping Line</label>
                    <select
                      className="select"
                      value={editing.shipping_line}
                      onChange={(e) => {
                        const ln = e.target.value;
                        const comp = defaultCompanyForLine(ln);
                        const lbl = MONTH_NAMES_ID[(editing.review_month || 1) - 1];
                        const newTitle = `Shipping Line Performance Review ${comp} for ${lbl} ${editing.review_year}`;
                        setEditing({ ...editing, shipping_line: ln, company_name: comp, title: newTitle, discussion_topic: newTitle });
                      }}
                    >
                      {MAJOR_LINE_GROUPS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Status Dokumen</label>
                    <select
                      className="select"
                      value={editing.status}
                      onChange={(e) => setEditing({ ...editing, status: e.target.value === "DRAFT" ? "DRAFT" : "FINAL" })}
                    >
                      <option value="DRAFT">DRAFT</option>
                      <option value="FINAL">FINAL (Siap Edar)</option>
                    </select>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="field">
                    <label>Judul Header Summary Meeting</label>
                    <input
                      className="input"
                      value={editing.title}
                      onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Topik pada Kotak PEMBAHASAN</label>
                    <input
                      className="input"
                      value={editing.discussion_topic}
                      onChange={(e) => setEditing({ ...editing, discussion_topic: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-grid-4">
                  <div className="field">
                    <label>Tanggal Rapat</label>
                    <input
                      type="date"
                      className="input mono"
                      value={editing.meeting_date}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          meeting_date: e.target.value,
                          meeting_day_label: formatIndonesianDayDate(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div className="field">
                    <label>Teks Hari / Tanggal</label>
                    <input
                      className="input"
                      value={editing.meeting_day_label}
                      onChange={(e) => setEditing({ ...editing, meeting_day_label: e.target.value })}
                      placeholder="Rabu, 09 Desember 2026"
                    />
                  </div>
                  <div className="field">
                    <label>Mulai — Selesai</label>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                      <input
                        className="input"
                        value={editing.start_time}
                        onChange={(e) => setEditing({ ...editing, start_time: e.target.value })}
                        placeholder="14:10 WIB"
                      />
                      <input
                        className="input"
                        value={editing.end_time}
                        onChange={(e) => setEditing({ ...editing, end_time: e.target.value })}
                        placeholder="16:10 WIB"
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label>Tempat Rapat</label>
                    <input
                      className="input"
                      value={editing.location}
                      onChange={(e) => setEditing({ ...editing, location: e.target.value })}
                      placeholder="Limousin Meeting Room, Branch Jakarta"
                    />
                  </div>
                </div>
              </div>

              {/* 2. DAFTAR HADIR */}
              <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 800, color: "#38BDF8", textTransform: "uppercase" }}>
                    2. Daftar Hadir ({editing.attendees.length} Peserta)
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          attendees: [...editing.attendees, ...DEFAULT_IKT_ATTENDEES.map((a) => ({ ...a }))],
                        })
                      }
                    >
                      + Tambah Tim PT IKT
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          attendees: [
                            ...editing.attendees,
                            { nama: "", perwakilan: `PT ${editing.company_name}`, jabatan: "Operasional" },
                          ],
                        })
                      }
                    >
                      + Tambah Baris Peserta
                    </button>
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 240, overflowY: "auto" }}>
                  {editing.attendees.map((att, idx) => (
                    <div key={idx} style={{ display: "grid", gridTemplateColumns: "32px 1.2fr 1.4fr 1.1fr auto", gap: 6, alignItems: "center" }}>
                      <span className="mono" style={{ textAlign: "center", fontSize: 12, color: "var(--text-muted)" }}>
                        {idx + 1}.
                      </span>
                      <input
                        className="input input-sm"
                        placeholder="Nama Peserta"
                        value={att.nama}
                        onChange={(e) => {
                          const next = [...editing.attendees];
                          next[idx] = { ...next[idx], nama: e.target.value };
                          setEditing({ ...editing, attendees: next });
                        }}
                      />
                      <input
                        className="input input-sm"
                        placeholder="Perwakilan / Instansi"
                        value={att.perwakilan}
                        onChange={(e) => {
                          const next = [...editing.attendees];
                          next[idx] = { ...next[idx], perwakilan: e.target.value };
                          setEditing({ ...editing, attendees: next });
                        }}
                      />
                      <input
                        className="input input-sm"
                        placeholder="Jabatan"
                        value={att.jabatan}
                        onChange={(e) => {
                          const next = [...editing.attendees];
                          next[idx] = { ...next[idx], jabatan: e.target.value };
                          setEditing({ ...editing, attendees: next });
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() =>
                          setEditing({
                            ...editing,
                            attendees: editing.attendees.filter((_, i) => i !== idx),
                          })
                        }
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* 3. SUMMARY MEETING SECTIONS (1..N & a..z) */}
              <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 800, color: "#38BDF8", textTransform: "uppercase" }}>
                    3. Isi Summary Meeting ({editing.sections.length} Bagian Pembahasan)
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        sections: [
                          ...editing.sections,
                          { title: "Pembahasan Tambahan", kind: "custom", items: [{ heading: "", body: "" }] },
                        ],
                      })
                    }
                  >
                    + Tambah Bagian Baru
                  </button>
                </div>

                {editing.sections.map((sec, sIdx) => (
                  <div
                    key={sIdx}
                    style={{
                      padding: 14,
                      borderRadius: 12,
                      background: "var(--bg-subtle)",
                      border: "1px solid var(--border)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <strong className="mono" style={{ fontSize: 14, color: "#38BDF8" }}>
                        {sIdx + 1}.
                      </strong>
                      <input
                        className="input"
                        style={{ fontWeight: 700 }}
                        value={sec.title}
                        onChange={(e) => updateSection(sIdx, { title: e.target.value })}
                      />
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => addSubItem(sIdx)}>
                        + Poin ({letterLabel(sec.items.length)})
                      </button>
                      {editing.sections.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() =>
                            setEditing({
                              ...editing,
                              sections: editing.sections.filter((_, i) => i !== sIdx),
                            })
                          }
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>

                    {sec.items.map((it, iIdx) => (
                      <div
                        key={iIdx}
                        style={{
                          padding: 10,
                          borderRadius: 10,
                          background: "var(--bg-surface)",
                          border: "1px solid var(--border)",
                          display: "flex",
                          flexDirection: "column",
                          gap: 8,
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span className="mono" style={{ fontWeight: 800, fontSize: 12.5, color: "var(--text-muted)", minWidth: 22 }}>
                            {letterLabel(iIdx)}.
                          </span>
                          <input
                            className="input input-sm"
                            style={{ fontWeight: 700 }}
                            placeholder="Judul sub-poin (cetak tebal, mis. Aktivitas Kapal dan BOR)"
                            value={it.heading}
                            onChange={(e) => updateSubItem(sIdx, iIdx, { heading: e.target.value })}
                          />
                          {sec.kind === "action" && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              title="Kirim Action Item ini ke menu Near-Miss & HSSE"
                              onClick={() => handleSendActionToNearMiss(it.heading, it.body, it.pic, it.deadline)}
                            >
                              <Send size={13} /> Near-Miss
                            </button>
                          )}
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => removeSubItem(sIdx, iIdx)}>
                            ✕
                          </button>
                        </div>
                        <textarea
                          className="textarea"
                          rows={2}
                          placeholder="Uraian detail pembahasan..."
                          value={it.body}
                          onChange={(e) => updateSubItem(sIdx, iIdx, { body: e.target.value })}
                        />
                        {sec.kind === "action" && (
                          <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr 1fr", gap: 8 }}>
                            <input
                              className="input input-sm"
                              placeholder="PIC Penanggung Jawab"
                              value={it.pic || ""}
                              onChange={(e) => updateSubItem(sIdx, iIdx, { pic: e.target.value })}
                            />
                            <input
                              type="date"
                              className="input input-sm mono"
                              value={it.deadline || ""}
                              onChange={(e) => updateSubItem(sIdx, iIdx, { deadline: e.target.value })}
                            />
                            <select
                              className="select input-sm"
                              value={it.status || "OPEN"}
                              onChange={(e) =>
                                updateSubItem(sIdx, iIdx, {
                                  status: e.target.value as "OPEN" | "IN PROGRESS" | "DONE",
                                })
                              }
                            >
                              <option value="OPEN">OPEN</option>
                              <option value="IN PROGRESS">IN PROGRESS</option>
                              <option value="DONE">DONE (Tuntas)</option>
                            </select>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              {/* 4. DOKUMENTASI FOTO RAPAT & LAMPIRAN DAFTAR HADIR */}
              <div className="form-grid" style={{ paddingTop: 12, borderTop: "1px solid var(--border)" }}>
                <div style={{ padding: 14, borderRadius: 12, background: "var(--bg-subtle)", border: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontSize: 13 }}>4. Foto Dokumentasi Rapat ({editing.doc_photos.length})</strong>
                    <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>
                      <Upload size={14} /> Tambah Foto
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        hidden
                        onChange={async (e) => {
                          const files = Array.from(e.target.files || []);
                          if (!files.length) return;
                          const loaded = await Promise.all(
                            files.map(async (f) => ({ caption: "", data: await readFileAsDataUrl(f) }))
                          );
                          setEditing({ ...editing, doc_photos: [...editing.doc_photos, ...loaded] });
                          e.currentTarget.value = "";
                        }}
                      />
                    </label>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
                    {editing.doc_photos.map((p, idx) => (
                      <div key={idx} style={{ padding: 6, borderRadius: 8, background: "var(--bg-canvas)", border: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 6 }}>
                        <img src={p.data} alt={`Dokumentasi ${idx + 1}`} style={{ width: "100%", height: 110, objectFit: "contain", borderRadius: 6 }} />
                        <div style={{ display: "flex", gap: 4 }}>
                          <input
                            className="input input-sm"
                            placeholder="Caption (opsional)"
                            value={p.caption}
                            onChange={(e) => {
                              const next = [...editing.doc_photos];
                              next[idx] = { ...next[idx], caption: e.target.value };
                              setEditing({ ...editing, doc_photos: next });
                            }}
                          />
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() =>
                              setEditing({
                                ...editing,
                                doc_photos: editing.doc_photos.filter((_, i) => i !== idx),
                              })
                            }
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ padding: 14, borderRadius: 12, background: "var(--bg-subtle)", border: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontSize: 13 }}>5. Lampiran Scan Daftar Hadir / TTD ({editing.attachment_photos.length})</strong>
                    <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>
                      <Upload size={14} /> Upload Lampiran
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        hidden
                        onChange={async (e) => {
                          const files = Array.from(e.target.files || []);
                          if (!files.length) return;
                          const loaded = await Promise.all(
                            files.map(async (f) => ({ caption: f.name, data: await readFileAsDataUrl(f) }))
                          );
                          setEditing({
                            ...editing,
                            attachment_photos: [...editing.attachment_photos, ...loaded],
                          });
                          e.currentTarget.value = "";
                        }}
                      />
                    </label>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
                    {editing.attachment_photos.map((p, idx) => (
                      <div key={idx} style={{ padding: 6, borderRadius: 8, background: "var(--bg-canvas)", border: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 6 }}>
                        <img src={p.data} alt={`Lampiran ${idx + 1}`} style={{ width: "100%", height: 110, objectFit: "contain", borderRadius: 6 }} />
                        <div style={{ display: "flex", gap: 4 }}>
                          <input
                            className="input input-sm"
                            placeholder="Nama lampiran"
                            value={p.caption}
                            onChange={(e) => {
                              const next = [...editing.attachment_photos];
                              next[idx] = { ...next[idx], caption: e.target.value };
                              setEditing({ ...editing, attachment_photos: next });
                            }}
                          />
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() =>
                              setEditing({
                                ...editing,
                                attachment_photos: editing.attachment_photos.filter((_, i) => i !== idx),
                              })
                            }
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
                <button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>
                  Batal
                </button>
                <button type="button" className="btn btn-primary" disabled={saving} onClick={handleSave}>
                  <CheckCircle2 size={15} />
                  <span>{saving ? "Menyimpan..." : "Simpan Notulensi Rapat"}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* OFFICIAL PELINDO IPCC PRINTABLE SUMMARY MEETING MODAL */}
      {printView && (
        <div
          className="nm-print-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPrintView(null);
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 65,
            background: "rgba(15,23,42,0.82)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            className="nm-print-sheet"
            style={{
              background: "#ffffff",
              color: "#0f172a",
              borderRadius: 14,
              width: "100%",
              maxWidth: 860,
              maxHeight: "93vh",
              overflowY: "auto",
              padding: "28px 34px",
              boxShadow: "0 28px 64px rgba(0,0,0,0.6)",
              fontFamily: "Calibri, Arial, sans-serif",
            }}
          >
            {/* ACTION BAR (HIDDEN ON PRINT) */}
            <div
              className="no-print"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 18,
                paddingBottom: 12,
                borderBottom: "1px solid #e2e8f0",
                flexWrap: "wrap",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
                <FileText size={16} color="#1d4ed8" />
                <span>Pratinjau Dokumen Resmi Summary Meeting (Format Pelindo IPCC)</span>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
                  <Printer size={14} /> Cetak / Simpan PDF
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ background: "#ffffff", color: "#0f172a", borderColor: "#cbd5e1" }}
                  onClick={() => handleExportWord(printView)}
                >
                  <Download size={14} /> Word (.doc)
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ background: "#ffffff", color: "#0f172a", borderColor: "#cbd5e1" }}
                  onClick={() => setPrintView(null)}
                >
                  Tutup
                </button>
              </div>
            </div>

            {/* OFFICIAL PELINDO HEADER BOX (MATCHING PDF TEMPLATE) */}
            <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 16 }}>
              <tbody>
                <tr>
                  <td
                    colSpan={3}
                    style={{
                      border: "1.5px solid #0f172a",
                      textAlign: "center",
                      fontWeight: 800,
                      fontSize: 15,
                      padding: "6px 10px",
                      letterSpacing: "0.03em",
                    }}
                  >
                    SUMMARY MEETING
                  </td>
                </tr>
                <tr>
                  <td style={{ border: "1.5px solid #0f172a", width: "30%", textAlign: "center", padding: "10px 12px" }}>
                    <img
                      src="/images/pelindo-ipcc-logo.png"
                      alt="Pelindo Multi Terminal — IPCC Terminal Kendaraan"
                      style={{ height: 42, width: "auto", maxWidth: "100%", objectFit: "contain", display: "inline-block" }}
                    />
                  </td>
                  <td
                    style={{
                      border: "1.5px solid #0f172a",
                      width: "50%",
                      textAlign: "center",
                      fontWeight: 700,
                      fontSize: 14.5,
                      lineHeight: 1.35,
                      padding: "10px 14px",
                    }}
                  >
                    {printView.title}
                  </td>
                  <td
                    style={{
                      border: "1.5px solid #0f172a",
                      width: "20%",
                      textAlign: "center",
                      fontSize: 12.5,
                      padding: "10px 8px",
                    }}
                  >
                    {MONTH_NAMES_ID[(printView.review_month || 1) - 1]} {printView.review_year}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* METADATA ROW: HARI/TANGGAL | MULAI | SELESAI | TEMPAT */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1.3fr 0.7fr 0.7fr 1.6fr",
                gap: 12,
                marginBottom: 18,
                fontSize: 12.5,
              }}
            >
              <div>
                <div style={{ fontWeight: 800, fontSize: 12 }}>HARI/TANGGAL</div>
                <div style={{ marginTop: 2 }}>{printView.meeting_day_label || formatIndonesianDayDate(printView.meeting_date)}</div>
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: 12 }}>MULAI</div>
                <div style={{ marginTop: 2 }}>{printView.start_time}</div>
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: 12 }}>SELESAI</div>
                <div style={{ marginTop: 2 }}>{printView.end_time}</div>
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: 12 }}>TEMPAT</div>
                <div style={{ marginTop: 2 }}>{printView.location}</div>
              </div>
            </div>

            {/* DAFTAR HADIR TABLE (SKY-BLUE HEADER MATCHING PDF) */}
            <div style={{ fontWeight: 800, fontSize: 13.5, marginBottom: 6 }}>DAFTAR HADIR</div>
            <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 18, fontSize: 12 }}>
              <thead>
                <tr style={{ background: "#9bd7f5" }}>
                  <th style={{ border: "1px solid #0f172a", padding: "5px 6px", width: 42, textAlign: "center", color: "#0f172a" }}>No</th>
                  <th style={{ border: "1px solid #0f172a", padding: "5px 8px", textAlign: "center", color: "#0f172a" }}>Nama</th>
                  <th style={{ border: "1px solid #0f172a", padding: "5px 8px", textAlign: "center", color: "#0f172a" }}>Perwakilan</th>
                  <th style={{ border: "1px solid #0f172a", padding: "5px 8px", textAlign: "center", color: "#0f172a" }}>Jabatan</th>
                </tr>
              </thead>
              <tbody>
                {printView.attendees.map((a, idx) => (
                  <tr key={idx}>
                    <td style={{ border: "1px solid #0f172a", padding: "4px 6px", textAlign: "center" }}>{idx + 1}</td>
                    <td style={{ border: "1px solid #0f172a", padding: "4px 8px" }}>{a.nama}</td>
                    <td style={{ border: "1px solid #0f172a", padding: "4px 8px" }}>{a.perwakilan}</td>
                    <td style={{ border: "1px solid #0f172a", padding: "4px 8px" }}>{a.jabatan}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* PEMBAHASAN & SUMMARY MEETING BOX */}
            <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 18 }}>
              <tbody>
                <tr>
                  <td style={{ border: "1px solid #0f172a", fontWeight: 800, fontSize: 13, padding: "6px 10px", textDecoration: "underline" }}>
                    PEMBAHASAN
                  </td>
                </tr>
                <tr>
                  <td style={{ border: "1px solid #0f172a", textAlign: "center", padding: "14px 12px", fontSize: 13.5 }}>
                    {printView.discussion_topic || printView.title}
                  </td>
                </tr>
                <tr>
                  <td style={{ border: "1px solid #0f172a", fontWeight: 800, fontSize: 13, padding: "6px 10px", textDecoration: "underline" }}>
                    SUMMARY MEETING
                  </td>
                </tr>
                <tr>
                  <td style={{ border: "1px solid #0f172a", padding: "14px 18px" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                      {printView.sections.map((sec, sIdx) => (
                        <div key={sIdx} style={{ breakInside: "avoid" }}>
                          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>
                            {sIdx + 1}. {sec.title}
                          </div>
                          <div style={{ display: "flex", flexDirection: "column", gap: 5, paddingLeft: 22 }}>
                            {sec.items.map((it, iIdx) => (
                              <div key={iIdx} style={{ fontSize: 12.5, lineHeight: 1.5, textAlign: "justify" }}>
                                <span style={{ marginRight: 6 }}>{letterLabel(iIdx)}.</span>
                                {it.heading && <strong>{it.heading}: </strong>}
                                <span>{it.body}</span>
                                {(it.pic || it.deadline || it.status) && (
                                  <div style={{ fontSize: 11, color: "#475569", marginLeft: 18, marginTop: 2 }}>
                                    PIC: <strong>{it.pic || "-"}</strong> • Target: <strong>{it.deadline || "-"}</strong> • Status: <strong>{it.status || "OPEN"}</strong>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>

            {/* DOKUMENTASI PAGE (ONLY RENDERED IF PHOTOS EXIST) */}
            {printView.doc_photos.length > 0 && (
              <div style={{ breakBefore: "page", marginTop: 18 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 14 }}>
                  <tbody>
                    <tr>
                      <td colSpan={3} style={{ border: "1.5px solid #0f172a", textAlign: "center", fontWeight: 800, fontSize: 14, padding: 5 }}>
                        SUMMARY MEETING
                      </td>
                    </tr>
                    <tr>
                      <td style={{ border: "1.5px solid #0f172a", width: "30%", textAlign: "center", padding: 8 }}>
                        <img src="/images/pelindo-ipcc-logo.png" alt="Pelindo IPCC" style={{ height: 36, objectFit: "contain" }} />
                      </td>
                      <td style={{ border: "1.5px solid #0f172a", width: "50%", textAlign: "center", fontWeight: 700, fontSize: 13.5, padding: 8 }}>
                        {printView.title}
                      </td>
                      <td style={{ border: "1.5px solid #0f172a", width: "20%", textAlign: "center", fontSize: 12, padding: 8 }}>
                        Dokumentasi
                      </td>
                    </tr>
                  </tbody>
                </table>
                <div style={{ border: "1.5px solid #0f172a" }}>
                  <div style={{ fontWeight: 800, fontSize: 13, padding: "6px 10px", borderBottom: "1px solid #0f172a" }}>
                    DOKUMENTASI
                  </div>
                  <div
                    style={{
                      padding: 10,
                      display: "grid",
                      gridTemplateColumns: printView.doc_photos.length === 1 ? "1fr" : "repeat(2, minmax(0, 1fr))",
                      gap: 10,
                    }}
                  >
                    {printView.doc_photos.map((p, idx) => (
                      <div
                        key={idx}
                        style={{
                          gridColumn: printView.doc_photos.length === 5 && idx === 2 ? "1 / -1" : undefined,
                          background: "#f8fafc",
                          border: "1px solid #e2e8f0",
                          padding: 4,
                          textAlign: "center",
                        }}
                      >
                        <img
                          src={p.data}
                          alt={p.caption || `Dokumentasi ${idx + 1}`}
                          style={{ width: "100%", maxHeight: 280, objectFit: "contain", display: "block", margin: "0 auto" }}
                        />
                        {p.caption && <div style={{ fontSize: 11, color: "#475569", marginTop: 4 }}>{p.caption}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* LAMPIRAN PAGE (SCAN DAFTAR HADIR / TTD) */}
            {printView.attachment_photos.length > 0 && (
              <div style={{ breakBefore: "page", marginTop: 18 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 14 }}>
                  <tbody>
                    <tr>
                      <td colSpan={3} style={{ border: "1.5px solid #0f172a", textAlign: "center", fontWeight: 800, fontSize: 14, padding: 5 }}>
                        SUMMARY MEETING
                      </td>
                    </tr>
                    <tr>
                      <td style={{ border: "1.5px solid #0f172a", width: "30%", textAlign: "center", padding: 8 }}>
                        <img src="/images/pelindo-ipcc-logo.png" alt="Pelindo IPCC" style={{ height: 36, objectFit: "contain" }} />
                      </td>
                      <td style={{ border: "1.5px solid #0f172a", width: "50%", textAlign: "center", fontWeight: 700, fontSize: 13.5, padding: 8 }}>
                        {printView.title}
                      </td>
                      <td style={{ border: "1.5px solid #0f172a", width: "20%", textAlign: "center", fontSize: 12, padding: 8 }}>
                        Lampiran
                      </td>
                    </tr>
                  </tbody>
                </table>
                <div style={{ border: "1.5px solid #0f172a" }}>
                  <div style={{ fontWeight: 800, fontSize: 13, padding: "6px 10px", borderBottom: "1px solid #0f172a" }}>
                    LAMPIRAN
                  </div>
                  <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 12 }}>
                    {printView.attachment_photos.map((p, idx) => (
                      <div key={idx} style={{ textAlign: "center" }}>
                        <img
                          src={p.data}
                          alt={p.caption || `Lampiran ${idx + 1}`}
                          style={{ width: "100%", maxHeight: 780, objectFit: "contain", display: "block", margin: "0 auto" }}
                        />
                        {p.caption && <div style={{ fontSize: 11, color: "#475569", marginTop: 4 }}>{p.caption}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function NotulensiPage() {
  return (
    <AppShell title="Notulensi Rapat (Summary Meeting)">
      <NotulensiContent />
    </AppShell>
  );
}
