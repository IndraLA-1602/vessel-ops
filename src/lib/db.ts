import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { hashPassword } from "./auth";
import { computeVesselKPI, sanitizeSheetName } from "./kpi";
import {
  MasterActivity,
  MasterStatus,
  MasterVessel,
  MeetingMinutesInput,
  MeetingMinutesRecord,
  NearMissInput,
  NearMissRecord,
  NearMissTimelineEvent,
  PptDraftPayload,
  PptDraftRecord,
  ShippingLineGroup,
  VesselActivityLog,
  VesselCallInput,
  VesselCallWithKPI,
  VesselDocument,
} from "./types";

const DB_DIR =
  process.env.DB_DIR ||
  process.env.RAILWAY_VOLUME_MOUNT_PATH ||
  path.join(process.cwd(), "data");
const DB_PATH = path.join(DB_DIR, "vessel_ops.db");
const SEED_PATH = path.join(process.cwd(), "data", "seed-november-2026.json");

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (_db) return _db;
  if (!fs.existsSync(/*turbopackIgnore: true*/ DB_DIR)) {
    fs.mkdirSync(/*turbopackIgnore: true*/ DB_DIR, { recursive: true });
  }
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  initSchema(db);
  seedIfEmpty(db);
  _db = db;
  return db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin','operator','viewer')),
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS master_vessels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      shipping_line TEXT NOT NULL DEFAULT '',
      shipping_agent TEXT NOT NULL DEFAULT '',
      loa REAL NOT NULL DEFAULT 0,
      gt REAL NOT NULL DEFAULT 0,
      berth_side TEXT NOT NULL DEFAULT '',
      start_kade REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS master_activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      type TEXT NOT NULL DEFAULT 'OPERATION',
      counted INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS master_statuses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL CHECK(category IN ('SANDAR','TOLAK')),
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      UNIQUE(category, name)
    );

    CREATE TABLE IF NOT EXISTS shipping_line_groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shipping_line TEXT UNIQUE NOT NULL,
      flag_group TEXT NOT NULL DEFAULT 'OTHERS',
      ksop_target REAL NOT NULL DEFAULT 140
    );

    CREATE TABLE IF NOT EXISTS vessel_calls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      period_year INTEGER NOT NULL,
      period_month INTEGER NOT NULL,
      sheet_label TEXT NOT NULL,
      meeting_date TEXT,
      realization_date TEXT,
      vessel_name TEXT NOT NULL,
      voyage TEXT NOT NULL DEFAULT '',
      shipping_line TEXT NOT NULL DEFAULT '',
      shipping_agent TEXT NOT NULL DEFAULT '',
      loa REAL NOT NULL DEFAULT 0,
      gt REAL NOT NULL DEFAULT 0,

      eta_month_date TEXT, eta_month_time TEXT,
      eta_2w_date TEXT, eta_2w_time TEXT,
      eta_date TEXT, eta_time TEXT,
      eta_daily_date TEXT, eta_daily_time TEXT,
      etb_date TEXT, etb_time TEXT,
      ets_date TEXT, ets_time TEXT,
      etc_date TEXT, etc_time TEXT,
      etd_date TEXT, etd_time TEXT,
      rpkop_date TEXT, rpkop_time TEXT,

      ata_date TEXT, ata_time TEXT,
      atb_date TEXT, atb_time TEXT,
      ats_date TEXT, ats_time TEXT,
      atc_date TEXT, atc_time TEXT,
      atd_date TEXT, atd_time TEXT,

      berth_name TEXT NOT NULL DEFAULT '',
      berth_side TEXT NOT NULL DEFAULT '',
      start_kade REAL NOT NULL DEFAULT 0,
      end_kade REAL NOT NULL DEFAULT 0,
      ex_vessel TEXT NOT NULL DEFAULT '',
      stevedoring TEXT NOT NULL DEFAULT '',
      gang_count TEXT NOT NULL DEFAULT '',
      equip_truck TEXT NOT NULL DEFAULT '0',
      equip_lowbed TEXT NOT NULL DEFAULT '0',
      equip_forklift TEXT NOT NULL DEFAULT '0',
      equip_tug_master TEXT NOT NULL DEFAULT '',

      status_sandar TEXT NOT NULL DEFAULT 'ON SCHEDULE',
      status_tolak TEXT NOT NULL DEFAULT 'ON SCHEDULE',
      status_sandar_internal TEXT NOT NULL DEFAULT '',
      remarks TEXT NOT NULL DEFAULT '',
      port_origin TEXT NOT NULL DEFAULT '',
      port_destination TEXT NOT NULL DEFAULT '',

      plan_disc_cbu INTEGER NOT NULL DEFAULT 0,
      plan_load_cbu INTEGER NOT NULL DEFAULT 0,
      plan_disc_truck INTEGER NOT NULL DEFAULT 0,
      plan_load_truck INTEGER NOT NULL DEFAULT 0,
      plan_disc_hh INTEGER NOT NULL DEFAULT 0,
      plan_load_hh INTEGER NOT NULL DEFAULT 0,
      plan_disc_part INTEGER NOT NULL DEFAULT 0,
      plan_load_part INTEGER NOT NULL DEFAULT 0,
      plan_disc_unitized INTEGER NOT NULL DEFAULT 0,
      plan_load_unitized INTEGER NOT NULL DEFAULT 0,
      plan_disc_motor INTEGER NOT NULL DEFAULT 0,
      plan_load_motor INTEGER NOT NULL DEFAULT 0,
      plan_disc_maffi INTEGER NOT NULL DEFAULT 0,
      plan_load_maffi INTEGER NOT NULL DEFAULT 0,

      act_disc_cbu INTEGER NOT NULL DEFAULT 0,
      act_load_cbu INTEGER NOT NULL DEFAULT 0,
      act_disc_truck INTEGER NOT NULL DEFAULT 0,
      act_load_truck INTEGER NOT NULL DEFAULT 0,
      act_disc_hh INTEGER NOT NULL DEFAULT 0,
      act_load_hh INTEGER NOT NULL DEFAULT 0,
      act_disc_part INTEGER NOT NULL DEFAULT 0,
      act_load_part INTEGER NOT NULL DEFAULT 0,
      act_disc_unitized INTEGER NOT NULL DEFAULT 0,
      act_load_unitized INTEGER NOT NULL DEFAULT 0,
      act_disc_motor INTEGER NOT NULL DEFAULT 0,
      act_load_motor INTEGER NOT NULL DEFAULT 0,
      act_disc_maffi INTEGER NOT NULL DEFAULT 0,
      act_load_maffi INTEGER NOT NULL DEFAULT 0,

      created_by TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_vessel_calls_period ON vessel_calls(period_year, period_month);

    CREATE TABLE IF NOT EXISTS vessel_activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vessel_call_id INTEGER NOT NULL REFERENCES vessel_calls(id) ON DELETE CASCADE,
      seq INTEGER NOT NULL DEFAULT 1,
      start_date TEXT,
      start_time TEXT,
      end_date TEXT,
      end_time TEXT,
      activity_name TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_activity_logs_call ON vessel_activity_logs(vessel_call_id);

    CREATE TABLE IF NOT EXISTS vessel_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vessel_call_id INTEGER NOT NULL REFERENCES vessel_calls(id) ON DELETE CASCADE,
      maker TEXT NOT NULL DEFAULT '',
      npe_time TEXT NOT NULL DEFAULT '',
      vin_list_time TEXT NOT NULL DEFAULT '',
      remarks TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS near_misses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      period_year INTEGER NOT NULL,
      period_month INTEGER NOT NULL,
      code TEXT NOT NULL DEFAULT '',
      vessel_name TEXT NOT NULL,
      voyage TEXT NOT NULL DEFAULT '',
      shipping_line TEXT NOT NULL DEFAULT 'NYK LINE',
      period_text TEXT NOT NULL DEFAULT '',
      reported_date TEXT NOT NULL DEFAULT '',
      ld_area TEXT NOT NULL DEFAULT 'L/D',
      category TEXT NOT NULL DEFAULT 'Operational',
      by_whom TEXT NOT NULL DEFAULT 'IKT',
      found_by TEXT NOT NULL DEFAULT 'Port captain',
      description TEXT NOT NULL,
      comment TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'OPEN',
      followup_stage INTEGER NOT NULL DEFAULT 1,
      constraint_note TEXT NOT NULL DEFAULT '',
      ikt_division TEXT NOT NULL DEFAULT 'Divisi Operasi & HSSE PT IKT Tbk',
      ikt_pic TEXT NOT NULL DEFAULT '',
      sla_date TEXT NOT NULL DEFAULT '',
      closed_date TEXT NOT NULL DEFAULT '',
      report_no TEXT NOT NULL DEFAULT '',
      root_cause TEXT NOT NULL DEFAULT '',
      corrective_action TEXT NOT NULL DEFAULT '',
      preventive_action TEXT NOT NULL DEFAULT '',
      before_photo TEXT NOT NULL DEFAULT '',
      after_photo TEXT NOT NULL DEFAULT '',
      timeline_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_near_misses_period ON near_misses(period_year, period_month);

    CREATE TABLE IF NOT EXISTS meeting_minutes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      review_year INTEGER NOT NULL,
      review_month INTEGER NOT NULL,
      shipping_line TEXT NOT NULL DEFAULT 'NYK LINE',
      company_name TEXT NOT NULL DEFAULT 'NYK Line Indonesia',
      title TEXT NOT NULL,
      meeting_date TEXT NOT NULL DEFAULT '',
      meeting_day_label TEXT NOT NULL DEFAULT '',
      start_time TEXT NOT NULL DEFAULT '',
      end_time TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      discussion_topic TEXT NOT NULL DEFAULT '',
      attendees_json TEXT NOT NULL DEFAULT '[]',
      sections_json TEXT NOT NULL DEFAULT '[]',
      doc_photos_json TEXT NOT NULL DEFAULT '[]',
      attachment_photos_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'FINAL',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_meeting_minutes_period ON meeting_minutes(review_year, review_month);

    CREATE TABLE IF NOT EXISTS ppt_drafts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      period_year INTEGER NOT NULL,
      period_month INTEGER NOT NULL,
      shipping_line TEXT NOT NULL DEFAULT 'NYK LINE',
      theme_id TEXT NOT NULL DEFAULT 'ocean',
      slide_count INTEGER NOT NULL DEFAULT 10,
      is_autosave INTEGER NOT NULL DEFAULT 0,
      payload_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_ppt_drafts_period ON ppt_drafts(period_year, period_month);
  `);

  // Safe migration for existing SQLite databases created before Track & Trace columns existed
  const nmCols = (db.prepare("PRAGMA table_info(near_misses)").all() as { name: string }[]).map((c) => c.name);
  if (!nmCols.includes("followup_stage")) {
    db.exec("ALTER TABLE near_misses ADD COLUMN followup_stage INTEGER NOT NULL DEFAULT 1");
    db.exec("UPDATE near_misses SET followup_stage = CASE WHEN status = 'CLOSED' THEN 5 WHEN status = 'IN PROGRESS' THEN 4 ELSE 2 END");
  }
  if (!nmCols.includes("constraint_note")) {
    db.exec("ALTER TABLE near_misses ADD COLUMN constraint_note TEXT NOT NULL DEFAULT ''");
    db.exec("UPDATE near_misses SET constraint_note = 'Menunggu jendela slot kosong operasional Yard untuk perataan elevasi paving permanen.' WHERE code = 'NM-202611-04' AND constraint_note = ''");
    db.exec("UPDATE near_misses SET constraint_note = 'Menunggu pengiriman sparepart 2 unit lampu sorot LED high-mast dari vendor elektrikal (ETA 5 hari kerja).' WHERE code = 'NM-202611-05' AND constraint_note = ''");
  }
}

function seedNearMissesIfEmpty(db: Database.Database) {
  const cnt = (db.prepare("SELECT COUNT(*) as c FROM near_misses").get() as { c: number }).c;
  if (cnt > 0) return;

  const seeds: NearMissInput[] = [
    {
      period_year: 2026, period_month: 9, code: "NM-202609-01",
      vessel_name: "MV. SERENITY LEADER", voyage: "094-095", shipping_line: "NYK LINE", period_text: "12 - 14 SEPTEMBER 2026",
      reported_date: "2026-09-13", ld_area: "L", category: "Safety Equipment", by_whom: "IKT", found_by: "Port Captain",
      description: "Wheel chock placement at stern ramp apron was insufficient during heavy vehicle loading.",
      comment: "Requested additional heavy-duty wheel chocks and pre-loading briefing for ramp crew.",
      status: "CLOSED", followup_stage: 5, constraint_note: "",
      ikt_division: "Divisi Operasi & HSSE PT IKT Tbk", ikt_pic: "Shift Manager & HSSE IKT",
      sla_date: "2026-09-18", closed_date: "2026-09-16", report_no: "BA-HSSE/IKT/IX/2026/008",
      root_cause: "Stok wheel chock heavy-duty di pos apron Dermaga Internasional berkurang karena sedang didistribusikan ke shift lain.",
      corrective_action: "Penambahan 16 unit wheel chock heavy-duty baru di rak khusus apron dermaga dan briefing kru ramp.",
      preventive_action: "Checklist ketersediaan wheel chock sebelum operasi kapal wajib ditandatangani Foreman & HSSE.",
      before_photo: "", after_photo: "",
      timeline: [
        { dt: "2026-09-13 11:20", actor: "Port Captain (NYK LINE)", status: "OPEN", note: "Temuan keterbatasan wheel chock di area stern ramp." },
        { dt: "2026-09-16 15:00", actor: "Divisi Operasi & HSSE PT IKT Tbk", status: "CLOSED", note: "16 unit wheel chock baru ditempatkan dan diverifikasi pada rapat bulanan September." }
      ]
    },
    {
      period_year: 2026, period_month: 10, code: "NM-202610-01",
      vessel_name: "MV. GRAND VENUS", voyage: "042-043", shipping_line: "NYK LINE", period_text: "09 - 11 OKTOBER 2026",
      reported_date: "2026-10-10", ld_area: "Yard", category: "Infrastructure", by_whom: "IKT", found_by: "BKJ & Port Captain",
      description: "Faded zebra crossing and lane markings near Yard C intersection reduced driver clarity at dusk.",
      comment: "Recommended repainting reflective lane markings before peak export volume.",
      status: "CLOSED", followup_stage: 5, constraint_note: "",
      ikt_division: "Divisi Fasilitas & Pemeliharaan PT IKT Tbk", ikt_pic: "Tim Sipil & Marka Jalan IKT",
      sla_date: "2026-10-20", closed_date: "2026-10-18", report_no: "BA-HSSE/IKT/X/2026/011",
      root_cause: "Keausan cat marka akibat lalu lintas intensif kendaraan CBU dan truk angkutan.",
      corrective_action: "Pengecatan ulang marka thermoplastic reflektif & zebra crossing sepanjang persimpangan Yard C selesai dilaksanakan.",
      preventive_action: "Audit visual kelayakan marka jalan setiap triwulan bersama tim HSSE.",
      before_photo: "", after_photo: "",
      timeline: [
        { dt: "2026-10-10 17:45", actor: "BKJ & Port Captain", status: "OPEN", note: "Marka lintasan & zebra crossing Yard C memudar saat sore/malam." },
        { dt: "2026-10-18 14:00", actor: "Divisi Fasilitas PT IKT Tbk", status: "CLOSED", note: "Pengecatan ulang marka reflektif selesai 100% dan diverifikasi aman." }
      ]
    },
    {
      period_year: 2026, period_month: 10, code: "NM-202610-02",
      vessel_name: "MV. MORNING LILY", voyage: "118-119", shipping_line: "GLOVIS", period_text: "22 - 23 OKTOBER 2026",
      reported_date: "2026-10-22", ld_area: "D", category: "Operational", by_whom: "Other", found_by: "Port Captain",
      description: "External car carrier queue spilled slightly onto internal shuttle corridor during shift change.",
      comment: "Need clearer holding bay signage and traffic marshall during peak receiving hours.",
      status: "IN PROGRESS", followup_stage: 4,
      constraint_note: "Koordinasi jadwal kedatangan truk car carrier dengan asosiasi ekspedisi masih dalam tahap sosialisasi jam slot gate.",
      ikt_division: "Divisi Operasi & HSSE PT IKT Tbk", ikt_pic: "Koordinator Gate & Traffic Control IKT",
      sla_date: "2026-11-15", closed_date: "", report_no: "",
      root_cause: "Kedatangan serentak truk car carrier eksternal di luar jam slot saat pergantian shift lapangan.",
      corrective_action: "Penempatan 2 petugas traffic marshall tambahan & rambu batas antrean sementara di koridor shuttle.",
      preventive_action: "Penerapan sistem penjadwalan slot gate digital (T-OS) bagi seluruh armada car carrier.",
      before_photo: "", after_photo: "",
      timeline: [
        { dt: "2026-10-22 18:10", actor: "Port Captain (GLOVIS)", status: "OPEN", note: "Antrean truk car carrier melebar ke jalur shuttle saat pergantian shift." },
        { dt: "2026-10-26 10:00", actor: "Divisi Operasi PT IKT Tbk", status: "IN PROGRESS", note: "Traffic marshall ditempatkan; sosialisasi slot gate ke asosiasi truk sedang berjalan." }
      ]
    },
    {
      period_year: 2026, period_month: 11, code: "NM-202611-01",
      vessel_name: "MV. DIONYSOS LEADER", voyage: "131-132", shipping_line: "NYK LINE", period_text: "30 OCTOBER - 01 NOVEMBER 2026",
      reported_date: "2026-10-31", ld_area: "L", category: "Safety Yard Condition", by_whom: "IKT", found_by: "BKJ & Port Captain",
      description: "During loading operation, several holes were observed on the yard floor, posing a safety risk to vehicle movement and personnel.",
      comment: "Have informed to IKT's to repair the damaged yard surface immediately and conduct regular yard inspections to prevent similar issues.",
      status: "CLOSED", followup_stage: 5, constraint_note: "",
      ikt_division: "Divisi Fasilitas & Pemeliharaan PT IKT Tbk", ikt_pic: "Tim Sipil & Perkerasan Yard IKT",
      sla_date: "2026-11-05", closed_date: "2026-11-04", report_no: "BA-HSSE/IKT/XI/2026/014",
      root_cause: "Degradasi lapisan perkerasan aspal pada jalur lintasan berat akibat beban berulang alat berat dan curah hujan.",
      corrective_action: "Penambalan hotmix & pemadatan permukaan lubang di jalur loading telah selesai dilaksanakan oleh Tim Fasilitas PT IKT Tbk.",
      preventive_action: "Inspeksi mingguan kondisi permukaan lapangan bersama tim HSSE & Operasi sebelum kegiatan kapal.",
      before_photo: "", after_photo: "",
      timeline: [
        { dt: "2026-10-31 14:20", actor: "BKJ & Port Captain (NYK LINE)", status: "OPEN", note: "Temuan beberapa lubang di permukaan lantai yard saat proses loading MV. Dionysos Leader." },
        { dt: "2026-11-01 09:00", actor: "RENDAL & HSSE PT IKT Tbk", status: "IN PROGRESS", note: "Pemasangan safety cone pembatas area lubang & penerbitan work order perbaikan ke Divisi Fasilitas." },
        { dt: "2026-11-04 16:30", actor: "Divisi Fasilitas PT IKT Tbk", status: "CLOSED", note: "Perbaikan dan pemadatan aspal selesai 100%, telah diverifikasi aman oleh HSSE PT IKT Tbk." }
      ]
    },
    {
      period_year: 2026, period_month: 11, code: "NM-202611-02",
      vessel_name: "MV. DIONYSOS LEADER", voyage: "131-132", shipping_line: "NYK LINE", period_text: "30 OCTOBER - 01 NOVEMBER 2026",
      reported_date: "2026-11-01", ld_area: "L", category: "Safety Equipment", by_whom: "IKT", found_by: "BKJ & Port Captain",
      description: "During loading operation, several safety equipment items (traffic cones) were found to be damaged and inadequate for proper traffic control.",
      comment: "Have informed to IKT's to replace the damaged safety equipment and ensure sufficient and proper safety devices are available during operations.",
      status: "CLOSED", followup_stage: 5, constraint_note: "",
      ikt_division: "Divisi Operasi & HSSE PT IKT Tbk", ikt_pic: "Koordinator HSSE Lapangan IKT",
      sla_date: "2026-11-06", closed_date: "2026-11-05", report_no: "BA-HSSE/IKT/XI/2026/015",
      root_cause: "Traffic cone mengalami keausan dan kerusakan fisik akibat sering tersenggol saat manuver kendaraan di jalur sempit.",
      corrective_action: "PT IKT Tbk telah mengganti 25 unit traffic cone reflektif baru beserta water barrier di zona ramp & yard loading.",
      preventive_action: "Checklist kelayakan perlengkapan K3 (traffic cone, stick lamp, rambu) wajib diperiksa setiap pergantian shift.",
      before_photo: "", after_photo: "",
      timeline: [
        { dt: "2026-11-01 10:15", actor: "BKJ & Port Captain (NYK LINE)", status: "OPEN", note: "Beberapa traffic cone rusak dan jumlahnya kurang memadai untuk pengaturan lalu lintas loading." },
        { dt: "2026-11-02 13:00", actor: "HSSE PT IKT Tbk", status: "IN PROGRESS", note: "Inventarisasi ulang kebutuhan traffic cone & pengajuan penggantian stok gudang K3." },
        { dt: "2026-11-05 11:00", actor: "Divisi Operasi & HSSE PT IKT Tbk", status: "CLOSED", note: "25 unit traffic cone reflektif baru telah ditempatkan dan diverifikasi di lapangan." }
      ]
    },
    {
      period_year: 2026, period_month: 11, code: "NM-202611-03",
      vessel_name: "MV. DREAM DIAMOND", voyage: "027-028", shipping_line: "NYK LINE", period_text: "16 - 18 NOVEMBER 2026",
      reported_date: "2026-11-17", ld_area: "Yard", category: "Safety Yard Condition", by_whom: "IKT", found_by: "Port captain",
      description: "During loading operation, a dog was observed entering the yard area, creating a potential hazard for vehicle movement and operations.",
      comment: "Have informed to IKT's to enhance yard security and access control to prevent unauthorized animals from entering the operational area.",
      status: "IN PROGRESS", followup_stage: 4, constraint_note: "",
      ikt_division: "Divisi Pengamanan & K3 PT IKT Tbk", ikt_pic: "Komandan Regu Security & HSSE IKT",
      sla_date: "2026-11-28", closed_date: "", report_no: "",
      root_cause: "Terdapat celah kecil pada pagar perimeter sisi utara dan akses gerbang yang terbuka saat pergantian arus kendaraan.",
      corrective_action: "Patroli pengamanan PT IKT Tbk segera mengevakuasi hewan keluar zona operasional dan memasang kawat jaring sementara.",
      preventive_action: "Perbaikan pagar perimeter permanen serta briefing rutin petugas gate untuk menjaga penutupan akses area steril.",
      before_photo: "", after_photo: "",
      timeline: [
        { dt: "2026-11-17 16:40", actor: "Port Captain (NYK LINE)", status: "OPEN", note: "Ditemukan anjing masuk ke area yard saat operasi loading MV. Dream Diamond." },
        { dt: "2026-11-19 08:30", actor: "Divisi Pengamanan & K3 PT IKT Tbk", status: "IN PROGRESS", note: "Penyisiran area yard dilakukan; menunggu penyelesaian penutupan celah pagar perimeter permanen." }
      ]
    },
    {
      period_year: 2026, period_month: 11, code: "NM-202611-04",
      vessel_name: "MV. PROCYON LEADER", voyage: "151-152", shipping_line: "NYK LINE", period_text: "21 - 22 NOVEMBER 2026",
      reported_date: "2026-11-21", ld_area: "L", category: "Infrastructure", by_whom: "IKT", found_by: "Port captain",
      description: "After rain, water puddles were found on the yard surface, creating a potential slip hazard for drivers and operators.",
      comment: "Have informed to IKT's to clean up the water puddles and improve the drainage system to prevent water accumulation during future rainfall.",
      status: "IN PROGRESS", followup_stage: 3,
      constraint_note: "Menunggu jendela slot kosong operasional Yard untuk pekerjaan perataan elevasi paving permanen (re-leveling).",
      ikt_division: "Divisi Fasilitas & Pemeliharaan PT IKT Tbk", ikt_pic: "Tim Sipil & Drainase IKT",
      sla_date: "2026-11-30", closed_date: "", report_no: "",
      root_cause: "Sedimentasi lumpur pada inlet saluran air serta sedikit penurunan elevasi paving di jalur lintasan utama lapangan.",
      corrective_action: "Pembersihan genangan dengan pompa penyedot & normalisasi saluran inlet sudah dilakukan oleh tim Fasilitas PT IKT Tbk.",
      preventive_action: "Penjadwalan perataan elevasi permukaan (re-leveling) area genangan serta pembersihan rutin saluran air sebelum musim hujan puncak.",
      before_photo: "", after_photo: "",
      timeline: [
        { dt: "2026-11-21 15:10", actor: "Port Captain (NYK LINE)", status: "OPEN", note: "Genangan air pasca hujan di permukaan yard berpotensi menyebabkan selip bagi driver & operator." },
        { dt: "2026-11-22 10:00", actor: "Divisi Fasilitas PT IKT Tbk", status: "IN PROGRESS", note: "Genangan telah disedot dan saluran dibersihkan; dijadwalkan perbaikan elevasi permukaan permanen." }
      ]
    },
    {
      period_year: 2026, period_month: 11, code: "NM-202611-05",
      vessel_name: "MV. CANOPUS LEADER", voyage: "239-240", shipping_line: "NYK LINE", period_text: "26 - 28 NOVEMBER 2026",
      reported_date: "2026-11-26", ld_area: "Yard", category: "Safety Yard Condition", by_whom: "IKT", found_by: "BKJ & Port Captain",
      description: "Insufficient lighting was observed beside the building area, resulting in reduced visibility during night operations.",
      comment: "Drivers were reminded to drive carefully and reduce speed when passing through the area, especially during nighttime operations due to limited visibility.",
      status: "OPEN", followup_stage: 2,
      constraint_note: "Menunggu pengiriman sparepart 2 unit lampu sorot LED high-mast dari vendor elektrikal (estimasi tiba 5 hari kerja).",
      ikt_division: "Divisi Fasilitas & Pemeliharaan PT IKT Tbk", ikt_pic: "Tim Elektrikal & Pencahayaan IKT",
      sla_date: "2026-12-03", closed_date: "", report_no: "",
      root_cause: "2 unit lampu sorot LED di sisi samping gedung mengalami penurunan intensitas cahaya / gangguan ballast.",
      corrective_action: "Menunggu penggantian 2 unit lampu sorot LED high-mast dan pemeriksaan lux meter malam hari oleh tim Elektrikal PT IKT Tbk.",
      preventive_action: "Pengukuran intensitas pencahayaan (lux meter) bulanan di seluruh jalur lintasan malam terminal.",
      before_photo: "", after_photo: "",
      timeline: [
        { dt: "2026-11-26 22:15", actor: "BKJ & Port Captain", status: "OPEN", note: "Pencahayaan di samping area gedung kurang memadai saat operasi malam; driver diimbau kurangi kecepatan." }
      ]
    },
    {
      period_year: 2026, period_month: 11, code: "NM-202611-06",
      vessel_name: "MV. CANOPUS LEADER", voyage: "239-240", shipping_line: "NYK LINE", period_text: "26 - 28 NOVEMBER 2026",
      reported_date: "2026-11-27", ld_area: "D", category: "Operational", by_whom: "Other/Cargo Dooring PIC", found_by: "Port captain",
      description: "A shuttle car transporting a driver from the cargo dooring team was observed not following the designated driving route.",
      comment: "The discharged cargo was Geely vehicles. BKJ's scope was limited to discharging the cargo from the vessel to the ship-side area only, while the cargo dooring operation from the ship-side area to the yard was carried out by another party.",
      status: "CLOSED", followup_stage: 5, constraint_note: "",
      ikt_division: "Divisi Operasi & HSSE PT IKT Tbk", ikt_pic: "HSSE & Safety Patrol PT IKT Tbk",
      sla_date: "2026-11-30", closed_date: "2026-11-29", report_no: "BA-HSSE/IKT/XI/2026/022",
      root_cause: "Pengemudi shuttle pihak ketiga (cargo dooring Geely) belum menerima safety induction jalur lalu lintas internal terminal terbaru.",
      corrective_action: "PT IKT Tbk menerbitkan teguran resmi kepada PIC Cargo Dooring, melakukan safety induction wajib, serta kegiatan Yokoten kepada Personil Operasi (Driver) Group A, B & C.",
      preventive_action: "Pengecekan kepatuhan rute di gate & pemasangan rambu arah tambahan di persimpangan ship-side ke yard.",
      before_photo: "", after_photo: "",
      timeline: [
        { dt: "2026-11-27 11:05", actor: "Port Captain (NYK LINE)", status: "OPEN", note: "Shuttle car tim cargo dooring tidak mengikuti jalur lalu lintas yang ditetapkan." },
        { dt: "2026-11-27 14:30", actor: "HSSE PT IKT Tbk", status: "IN PROGRESS", note: "Pemanggilan PIC Cargo Dooring & briefing ulang peta rute internal terminal." },
        { dt: "2026-11-29 10:00", actor: "Divisi Operasi & HSSE PT IKT Tbk", status: "CLOSED", note: "Yokoten & safety induction selesai dilakukan dan didokumentasikan pada laporan bulanan." }
      ]
    },
    {
      period_year: 2026, period_month: 11, code: "NM-202611-07",
      vessel_name: "MV. CANOPUS LEADER", voyage: "239-240", shipping_line: "NYK LINE", period_text: "26 - 28 NOVEMBER 2026",
      reported_date: "2026-11-27", ld_area: "L/D", category: "Operational", by_whom: "Other/Yard", found_by: "Port captain",
      description: "Due to the limited maneuvering space in Yard A for cargo loading/discharging operations via the side ramp, several units stored in Yard A needed to be relocated.",
      comment: "Coordination with IKT PIC and they follow up to provide some driver to shifting the units directly.",
      status: "CLOSED", followup_stage: 5, constraint_note: "",
      ikt_division: "Divisi Operasi & HSSE PT IKT Tbk", ikt_pic: "PIC Yard A & Shift Manager IKT",
      sla_date: "2026-11-28", closed_date: "2026-11-27", report_no: "BA-HSSE/IKT/XI/2026/023",
      root_cause: "Kepadatan stok unit di Yard A mengurangi ruang putar untuk kegiatan muat/bongkar melalui side ramp.",
      corrective_action: "PIC PT Indonesia Kendaraan Terminal Tbk langsung mengerahkan driver shifting untuk merelokasi unit di Yard A sehingga ruang manuver side ramp kembali aman.",
      preventive_action: "Koordinasi ruang manuver side ramp H-1 pada Rapat Koordinasi Penyandaran Kapal (RENDAL).",
      before_photo: "", after_photo: "",
      timeline: [
        { dt: "2026-11-27 13:10", actor: "Port Captain (NYK LINE)", status: "OPEN", note: "Ruang manuver Yard A sempit untuk operasi side ramp; diperlukan relokasi beberapa unit." },
        { dt: "2026-11-27 14:15", actor: "PIC Yard PT IKT Tbk", status: "CLOSED", note: "Tim driver shifting PT IKT Tbk langsung memindahkan unit sehingga operasi side ramp berjalan lancar." }
      ]
    },
  ];

  const ins = db.prepare(`
    INSERT INTO near_misses (
      period_year, period_month, code, vessel_name, voyage, shipping_line, period_text,
      reported_date, ld_area, category, by_whom, found_by, description, comment,
      status, followup_stage, constraint_note, ikt_division, ikt_pic, sla_date, closed_date, report_no,
      root_cause, corrective_action, preventive_action, before_photo, after_photo, timeline_json
    ) VALUES (
      @period_year, @period_month, @code, @vessel_name, @voyage, @shipping_line, @period_text,
      @reported_date, @ld_area, @category, @by_whom, @found_by, @description, @comment,
      @status, @followup_stage, @constraint_note, @ikt_division, @ikt_pic, @sla_date, @closed_date, @report_no,
      @root_cause, @corrective_action, @preventive_action, @before_photo, @after_photo, @timeline_json
    )
  `);
  const tx = db.transaction(() => {
    for (const s of seeds) {
      ins.run({
        ...s,
        followup_stage: s.followup_stage ?? (s.status === "CLOSED" ? 5 : s.status === "IN PROGRESS" ? 3 : 1),
        constraint_note: s.constraint_note ?? "",
        timeline_json: JSON.stringify(s.timeline || []),
      });
    }
  });
  tx();
}

function seedIfEmpty(db: Database.Database) {
  const userCount = (db.prepare("SELECT COUNT(*) as c FROM users").get() as { c: number }).c;
  if (userCount === 0) {
    const insUser = db.prepare(
      "INSERT INTO users (username, full_name, password_hash, role, active) VALUES (?, ?, ?, ?, 1)"
    );
    insUser.run("admin", "Administrator RENDAL", hashPassword("admin123"), "admin");
    insUser.run("operator", "Operator Perencanaan & Pengendalian", hashPassword("operator123"), "operator");
    insUser.run("viewer", "Manajemen / Viewer", hashPassword("viewer123"), "viewer");
  }

  seedNearMissesIfEmpty(db);
  seedMeetingMinutesIfEmpty(db);

  const mvCount = (db.prepare("SELECT COUNT(*) as c FROM master_vessels").get() as { c: number }).c;
  if (mvCount > 0 || !fs.existsSync(SEED_PATH)) return;

  const seed = JSON.parse(fs.readFileSync(SEED_PATH, "utf8"));

  const seedAll = db.transaction(() => {
    const insMV = db.prepare(
      `INSERT OR IGNORE INTO master_vessels (name, shipping_line, shipping_agent, loa, gt, berth_side, start_kade)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const v of seed.master_vessels || []) {
      insMV.run(v.name, v.shipping_line, v.shipping_agent, v.loa, v.gt, v.berth_side, v.start_kade);
    }

    const insAct = db.prepare(
      "INSERT OR IGNORE INTO master_activities (name, type, counted) VALUES (?, ?, ?)"
    );
    for (const a of seed.activities || []) {
      insAct.run(a.name, a.type, a.counted ? 1 : 0);
    }

    const insStat = db.prepare(
      "INSERT OR IGNORE INTO master_statuses (category, name, sort_order) VALUES (?, ?, ?)"
    );
    (seed.sandar_statuses || []).forEach((s: string, i: number) => insStat.run("SANDAR", s, i + 1));
    (seed.tolak_statuses || []).forEach((s: string, i: number) => insStat.run("TOLAK", s, i + 1));

    const insGroup = db.prepare(
      "INSERT OR IGNORE INTO shipping_line_groups (shipping_line, flag_group, ksop_target) VALUES (?, ?, 140)"
    );
    for (const g of seed.shipping_line_flags || []) {
      insGroup.run(g.shipping_line, g.flag_group);
    }

    const callCount = (db.prepare("SELECT COUNT(*) as c FROM vessel_calls").get() as { c: number }).c;
    if (callCount === 0) {
      for (const vc of seed.vessel_calls || []) {
        insertVesselCallTx(db, vc, "seed");
      }
    }
  });

  seedAll();
}

export function insertVesselCallTx(
  db: Database.Database,
  input: VesselCallInput & { sheet_name?: string },
  createdBy: string
): number {
  const sheetLabel =
    input.sheet_name?.trim() || sanitizeSheetName(input.vessel_name, input.voyage);
  const endKade =
    input.end_kade && input.end_kade > 0
      ? input.end_kade
      : (Number(input.start_kade) || 0) + (Number(input.loa) || 0);

  const stmt = db.prepare(`
    INSERT INTO vessel_calls (
      period_year, period_month, sheet_label, meeting_date, realization_date,
      vessel_name, voyage, shipping_line, shipping_agent, loa, gt,
      eta_month_date, eta_month_time, eta_2w_date, eta_2w_time,
      eta_date, eta_time, eta_daily_date, eta_daily_time,
      etb_date, etb_time, ets_date, ets_time, etc_date, etc_time,
      etd_date, etd_time, rpkop_date, rpkop_time,
      ata_date, ata_time, atb_date, atb_time, ats_date, ats_time,
      atc_date, atc_time, atd_date, atd_time,
      berth_name, berth_side, start_kade, end_kade, ex_vessel,
      stevedoring, gang_count, equip_truck, equip_lowbed, equip_forklift, equip_tug_master,
      status_sandar, status_tolak, status_sandar_internal, remarks, port_origin, port_destination,
      plan_disc_cbu, plan_load_cbu, plan_disc_truck, plan_load_truck,
      plan_disc_hh, plan_load_hh, plan_disc_part, plan_load_part,
      plan_disc_unitized, plan_load_unitized, plan_disc_motor, plan_load_motor,
      plan_disc_maffi, plan_load_maffi,
      act_disc_cbu, act_load_cbu, act_disc_truck, act_load_truck,
      act_disc_hh, act_load_hh, act_disc_part, act_load_part,
      act_disc_unitized, act_load_unitized, act_disc_motor, act_load_motor,
      act_disc_maffi, act_load_maffi,
      created_by
    ) VALUES (
      @period_year, @period_month, @sheet_label, @meeting_date, @realization_date,
      @vessel_name, @voyage, @shipping_line, @shipping_agent, @loa, @gt,
      @eta_month_date, @eta_month_time, @eta_2w_date, @eta_2w_time,
      @eta_date, @eta_time, @eta_daily_date, @eta_daily_time,
      @etb_date, @etb_time, @ets_date, @ets_time, @etc_date, @etc_time,
      @etd_date, @etd_time, @rpkop_date, @rpkop_time,
      @ata_date, @ata_time, @atb_date, @atb_time, @ats_date, @ats_time,
      @atc_date, @atc_time, @atd_date, @atd_time,
      @berth_name, @berth_side, @start_kade, @end_kade, @ex_vessel,
      @stevedoring, @gang_count, @equip_truck, @equip_lowbed, @equip_forklift, @equip_tug_master,
      @status_sandar, @status_tolak, @status_sandar_internal, @remarks, @port_origin, @port_destination,
      @plan_disc_cbu, @plan_load_cbu, @plan_disc_truck, @plan_load_truck,
      @plan_disc_hh, @plan_load_hh, @plan_disc_part, @plan_load_part,
      @plan_disc_unitized, @plan_load_unitized, @plan_disc_motor, @plan_load_motor,
      @plan_disc_maffi, @plan_load_maffi,
      @act_disc_cbu, @act_load_cbu, @act_disc_truck, @act_load_truck,
      @act_disc_hh, @act_load_hh, @act_disc_part, @act_load_part,
      @act_disc_unitized, @act_load_unitized, @act_disc_motor, @act_load_motor,
      @act_disc_maffi, @act_load_maffi,
      @created_by
    )
  `);

  const res = stmt.run({
    period_year: Number(input.period_year) || 2026,
    period_month: Number(input.period_month) || 11,
    sheet_label: sheetLabel,
    meeting_date: input.meeting_date || null,
    realization_date: input.realization_date || input.atd_date || null,
    vessel_name: (input.vessel_name || "").trim(),
    voyage: (input.voyage || "").trim(),
    shipping_line: (input.shipping_line || "").trim(),
    shipping_agent: (input.shipping_agent || "").trim(),
    loa: Number(input.loa) || 0,
    gt: Number(input.gt) || 0,
    eta_month_date: input.eta_month_date || null,
    eta_month_time: input.eta_month_time || null,
    eta_2w_date: input.eta_2w_date || null,
    eta_2w_time: input.eta_2w_time || null,
    eta_date: input.eta_date || null,
    eta_time: input.eta_time || null,
    eta_daily_date: input.eta_daily_date || null,
    eta_daily_time: input.eta_daily_time || null,
    etb_date: input.etb_date || null,
    etb_time: input.etb_time || null,
    ets_date: input.ets_date || null,
    ets_time: input.ets_time || null,
    etc_date: input.etc_date || null,
    etc_time: input.etc_time || null,
    etd_date: input.etd_date || null,
    etd_time: input.etd_time || null,
    rpkop_date: input.rpkop_date || null,
    rpkop_time: input.rpkop_time || null,
    ata_date: input.ata_date || null,
    ata_time: input.ata_time || null,
    atb_date: input.atb_date || null,
    atb_time: input.atb_time || null,
    ats_date: input.ats_date || null,
    ats_time: input.ats_time || null,
    atc_date: input.atc_date || null,
    atc_time: input.atc_time || null,
    atd_date: input.atd_date || null,
    atd_time: input.atd_time || null,
    berth_name: input.berth_name || "",
    berth_side: input.berth_side || "",
    start_kade: Number(input.start_kade) || 0,
    end_kade: endKade,
    ex_vessel: input.ex_vessel || "",
    stevedoring: input.stevedoring || "",
    gang_count: input.gang_count || "",
    equip_truck: String(input.equip_truck ?? "0"),
    equip_lowbed: String(input.equip_lowbed ?? "0"),
    equip_forklift: String(input.equip_forklift ?? "0"),
    equip_tug_master: String(input.equip_tug_master ?? ""),
    status_sandar: input.status_sandar || "ON SCHEDULE",
    status_tolak: input.status_tolak || "ON SCHEDULE",
    status_sandar_internal: input.status_sandar_internal || "",
    remarks: input.remarks || "",
    port_origin: input.port_origin || "",
    port_destination: input.port_destination || "",
    plan_disc_cbu: Number(input.plan_disc_cbu) || 0,
    plan_load_cbu: Number(input.plan_load_cbu) || 0,
    plan_disc_truck: Number(input.plan_disc_truck) || 0,
    plan_load_truck: Number(input.plan_load_truck) || 0,
    plan_disc_hh: Number(input.plan_disc_hh) || 0,
    plan_load_hh: Number(input.plan_load_hh) || 0,
    plan_disc_part: Number(input.plan_disc_part) || 0,
    plan_load_part: Number(input.plan_load_part) || 0,
    plan_disc_unitized: Number(input.plan_disc_unitized) || 0,
    plan_load_unitized: Number(input.plan_load_unitized) || 0,
    plan_disc_motor: Number(input.plan_disc_motor) || 0,
    plan_load_motor: Number(input.plan_load_motor) || 0,
    plan_disc_maffi: Number(input.plan_disc_maffi) || 0,
    plan_load_maffi: Number(input.plan_load_maffi) || 0,
    act_disc_cbu: Number(input.act_disc_cbu) || 0,
    act_load_cbu: Number(input.act_load_cbu) || 0,
    act_disc_truck: Number(input.act_disc_truck) || 0,
    act_load_truck: Number(input.act_load_truck) || 0,
    act_disc_hh: Number(input.act_disc_hh) || 0,
    act_load_hh: Number(input.act_load_hh) || 0,
    act_disc_part: Number(input.act_disc_part) || 0,
    act_load_part: Number(input.act_load_part) || 0,
    act_disc_unitized: Number(input.act_disc_unitized) || 0,
    act_load_unitized: Number(input.act_load_unitized) || 0,
    act_disc_motor: Number(input.act_disc_motor) || 0,
    act_load_motor: Number(input.act_load_motor) || 0,
    act_disc_maffi: Number(input.act_disc_maffi) || 0,
    act_load_maffi: Number(input.act_load_maffi) || 0,
    created_by: createdBy,
  });

  const callId = Number(res.lastInsertRowid);
  replaceCallChildrenTx(db, callId, input.activities || [], input.documents || []);
  return callId;
}

export function replaceCallChildrenTx(
  db: Database.Database,
  callId: number,
  activities: VesselActivityLog[],
  documents: VesselDocument[]
) {
  db.prepare("DELETE FROM vessel_activity_logs WHERE vessel_call_id = ?").run(callId);
  const insLog = db.prepare(
    `INSERT INTO vessel_activity_logs (vessel_call_id, seq, start_date, start_time, end_date, end_time, activity_name)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  activities.forEach((a, i) => {
    if (a.activity_name && a.activity_name.trim()) {
      insLog.run(
        callId,
        i + 1,
        a.start_date || null,
        a.start_time || null,
        a.end_date || null,
        a.end_time || null,
        a.activity_name.trim()
      );
    }
  });

  db.prepare("DELETE FROM vessel_documents WHERE vessel_call_id = ?").run(callId);
  const insDoc = db.prepare(
    `INSERT INTO vessel_documents (vessel_call_id, maker, npe_time, vin_list_time, remarks)
     VALUES (?, ?, ?, ?, ?)`
  );
  for (const d of documents) {
    if (d.maker || d.npe_time || d.vin_list_time || d.remarks) {
      insDoc.run(callId, d.maker || "", d.npe_time || "", d.vin_list_time || "", d.remarks || "");
    }
  }
}

export function getMasterReferenceMaps(db: Database.Database) {
  const actRows = db
    .prepare("SELECT id, name, type, counted FROM master_activities ORDER BY name")
    .all() as { id: number; name: string; type: string; counted: number }[];
  const activities: MasterActivity[] = actRows.map((r) => ({
    id: r.id,
    name: r.name,
    type: r.type as MasterActivity["type"],
    counted: r.counted === 1,
  }));
  const activityMap = new Map<string, MasterActivity>();
  for (const a of activities) {
    activityMap.set(a.name.trim().toUpperCase(), a);
  }

  const groupRows = db
    .prepare("SELECT id, shipping_line, flag_group, ksop_target FROM shipping_line_groups ORDER BY shipping_line")
    .all() as ShippingLineGroup[];
  const groupMap = new Map<string, ShippingLineGroup>();
  for (const g of groupRows) {
    groupMap.set(g.shipping_line.trim().toUpperCase(), g);
  }

  const statuses = db
    .prepare("SELECT id, category, name, sort_order FROM master_statuses ORDER BY category, sort_order, name")
    .all() as MasterStatus[];

  return { activities, activityMap, groups: groupRows, groupMap, statuses };
}

export function listVesselCallsWithKPI(
  year: number,
  month: number
): VesselCallWithKPI[] {
  const db = getDb();
  const { activityMap, groupMap } = getMasterReferenceMaps(db);

  const calls = db
    .prepare(
      `SELECT * FROM vessel_calls
       WHERE period_year = ? AND period_month = ?
       ORDER BY COALESCE(atb_date, etb_date, eta_date, '9999-99-99'), COALESCE(atb_time, etb_time, '00:00'), id`
    )
    .all(year, month) as (VesselCallInput & {
    id: number;
    sheet_label: string;
    created_by: string | null;
    updated_at: string;
  })[];

  if (calls.length === 0) return [];

  const callIds = calls.map((c) => c.id);
  const placeholders = callIds.map(() => "?").join(",");

  const allLogs = db
    .prepare(
      `SELECT * FROM vessel_activity_logs WHERE vessel_call_id IN (${placeholders}) ORDER BY vessel_call_id, seq, id`
    )
    .all(...callIds) as VesselActivityLog[];

  const allDocs = db
    .prepare(
      `SELECT * FROM vessel_documents WHERE vessel_call_id IN (${placeholders}) ORDER BY vessel_call_id, id`
    )
    .all(...callIds) as VesselDocument[];

  const logsByCall = new Map<number, VesselActivityLog[]>();
  for (const l of allLogs) {
    const cid = l.vessel_call_id!;
    if (!logsByCall.has(cid)) logsByCall.set(cid, []);
    logsByCall.get(cid)!.push(l);
  }

  const docsByCall = new Map<number, VesselDocument[]>();
  for (const d of allDocs) {
    const cid = d.vessel_call_id!;
    if (!docsByCall.has(cid)) docsByCall.set(cid, []);
    docsByCall.get(cid)!.push(d);
  }

  return calls.map((call) => {
    const rawLogs = logsByCall.get(call.id) || [];
    const docs = docsByCall.get(call.id) || [];
    const { kpi, enrichedLogs } = computeVesselKPI(
      { ...call, activities: rawLogs, documents: docs },
      activityMap,
      groupMap
    );
    return {
      ...call,
      activities: enrichedLogs,
      documents: docs,
      kpi,
    };
  });
}

export function getVesselCallById(id: number): VesselCallWithKPI | null {
  const db = getDb();
  const call = db.prepare("SELECT * FROM vessel_calls WHERE id = ?").get(id) as
    | (VesselCallInput & {
        id: number;
        sheet_label: string;
        created_by: string | null;
        updated_at: string;
      })
    | undefined;
  if (!call) return null;

  const { activityMap, groupMap } = getMasterReferenceMaps(db);
  const rawLogs = db
    .prepare("SELECT * FROM vessel_activity_logs WHERE vessel_call_id = ? ORDER BY seq, id")
    .all(id) as VesselActivityLog[];
  const docs = db
    .prepare("SELECT * FROM vessel_documents WHERE vessel_call_id = ? ORDER BY id")
    .all(id) as VesselDocument[];

  const { kpi, enrichedLogs } = computeVesselKPI(
    { ...call, activities: rawLogs, documents: docs },
    activityMap,
    groupMap
  );
  return {
    ...call,
    activities: enrichedLogs,
    documents: docs,
    kpi,
  };
}

export function listMasterVessels(query = "", limit = 100): MasterVessel[] {
  const db = getDb();
  if (query.trim()) {
    const q = `%${query.trim()}%`;
    return db
      .prepare(
        `SELECT * FROM master_vessels
         WHERE name LIKE ? OR shipping_line LIKE ? OR shipping_agent LIKE ?
         ORDER BY name LIMIT ?`
      )
      .all(q, q, q, limit) as MasterVessel[];
  }
  return db
    .prepare("SELECT * FROM master_vessels ORDER BY name LIMIT ?")
    .all(limit) as MasterVessel[];
}

export function listAvailablePeriods(): { year: number; month: number; count: number }[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT period_year as year, period_month as month, COUNT(*) as count
       FROM vessel_calls
       GROUP BY period_year, period_month
       ORDER BY period_year DESC, period_month DESC`
    )
    .all() as { year: number; month: number; count: number }[];
}

function hydrateNearMiss(row: Record<string, unknown>): NearMissRecord {
  let timeline: NearMissTimelineEvent[] = [];
  try {
    timeline = JSON.parse(String(row.timeline_json || "[]"));
  } catch {
    timeline = [];
  }
  return {
    id: Number(row.id),
    period_year: Number(row.period_year),
    period_month: Number(row.period_month),
    code: String(row.code || ""),
    vessel_name: String(row.vessel_name || ""),
    voyage: String(row.voyage || ""),
    shipping_line: String(row.shipping_line || "NYK LINE"),
    period_text: String(row.period_text || ""),
    reported_date: String(row.reported_date || ""),
    ld_area: String(row.ld_area || "L/D"),
    category: String(row.category || "Operational"),
    by_whom: String(row.by_whom || "IKT"),
    found_by: String(row.found_by || ""),
    description: String(row.description || ""),
    comment: String(row.comment || ""),
    status: (String(row.status || "OPEN") as NearMissRecord["status"]),
    followup_stage: Number(
      row.followup_stage ??
        (String(row.status) === "CLOSED" ? 5 : String(row.status) === "IN PROGRESS" ? 3 : 1)
    ),
    constraint_note: String(row.constraint_note || ""),
    ikt_division: String(row.ikt_division || ""),
    ikt_pic: String(row.ikt_pic || ""),
    sla_date: String(row.sla_date || ""),
    closed_date: String(row.closed_date || ""),
    report_no: String(row.report_no || ""),
    root_cause: String(row.root_cause || ""),
    corrective_action: String(row.corrective_action || ""),
    preventive_action: String(row.preventive_action || ""),
    before_photo: String(row.before_photo || ""),
    after_photo: String(row.after_photo || ""),
    timeline,
    updated_at: String(row.updated_at || ""),
  };
}

export function listNearMisses(year: number, month?: number | null): NearMissRecord[] {
  const db = getDb();
  const rows =
    month && month >= 1 && month <= 12
      ? (db
          .prepare(
            `SELECT * FROM near_misses
             WHERE period_year = ? AND period_month = ?
             ORDER BY reported_date DESC, id DESC`
          )
          .all(year, month) as Record<string, unknown>[])
      : (db
          .prepare(
            `SELECT * FROM near_misses
             WHERE period_year = ?
             ORDER BY period_month ASC, reported_date DESC, id DESC`
          )
          .all(year) as Record<string, unknown>[]);
  return rows.map(hydrateNearMiss);
}

export function getNearMissById(id: number): NearMissRecord | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM near_misses WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? hydrateNearMiss(row) : null;
}

export function createNearMiss(input: NearMissInput): NearMissRecord {
  const db = getDb();
  const count = (
    db
      .prepare("SELECT COUNT(*) as c FROM near_misses WHERE period_year = ? AND period_month = ?")
      .get(input.period_year, input.period_month) as { c: number }
  ).c;
  const code =
    input.code?.trim() ||
    `NM-${input.period_year}${String(input.period_month).padStart(2, "0")}-${String(count + 1).padStart(2, "0")}`;
  const defaultStage = input.status === "CLOSED" ? 5 : input.status === "IN PROGRESS" ? 3 : 1;

  const info = db
    .prepare(`
      INSERT INTO near_misses (
        period_year, period_month, code, vessel_name, voyage, shipping_line, period_text,
        reported_date, ld_area, category, by_whom, found_by, description, comment,
        status, followup_stage, constraint_note, ikt_division, ikt_pic, sla_date, closed_date, report_no,
        root_cause, corrective_action, preventive_action, before_photo, after_photo, timeline_json
      ) VALUES (
        @period_year, @period_month, @code, @vessel_name, @voyage, @shipping_line, @period_text,
        @reported_date, @ld_area, @category, @by_whom, @found_by, @description, @comment,
        @status, @followup_stage, @constraint_note, @ikt_division, @ikt_pic, @sla_date, @closed_date, @report_no,
        @root_cause, @corrective_action, @preventive_action, @before_photo, @after_photo, @timeline_json
      )
    `)
    .run({
      ...input,
      code,
      followup_stage: Number(input.followup_stage) || defaultStage,
      constraint_note: input.constraint_note?.trim() || "",
      timeline_json: JSON.stringify(input.timeline || []),
    });

  return getNearMissById(Number(info.lastInsertRowid))!;
}

export function updateNearMiss(id: number, patch: Partial<NearMissInput>): NearMissRecord | null {
  const existing = getNearMissById(id);
  if (!existing) return null;
  const merged: NearMissInput = {
    ...existing,
    ...patch,
    timeline: patch.timeline ?? existing.timeline,
  };
  const db = getDb();
  db.prepare(`
    UPDATE near_misses SET
      period_year = @period_year, period_month = @period_month,
      code = @code, vessel_name = @vessel_name, voyage = @voyage, shipping_line = @shipping_line,
      period_text = @period_text, reported_date = @reported_date, ld_area = @ld_area,
      category = @category, by_whom = @by_whom, found_by = @found_by,
      description = @description, comment = @comment, status = @status,
      followup_stage = @followup_stage, constraint_note = @constraint_note,
      ikt_division = @ikt_division, ikt_pic = @ikt_pic, sla_date = @sla_date,
      closed_date = @closed_date, report_no = @report_no, root_cause = @root_cause,
      corrective_action = @corrective_action, preventive_action = @preventive_action,
      before_photo = @before_photo, after_photo = @after_photo,
      timeline_json = @timeline_json, updated_at = datetime('now')
    WHERE id = @id
  `).run({
    ...merged,
    id,
    followup_stage: Number(merged.followup_stage) || (merged.status === "CLOSED" ? 5 : merged.status === "IN PROGRESS" ? 3 : 1),
    constraint_note: merged.constraint_note?.trim() || "",
    timeline_json: JSON.stringify(merged.timeline || []),
  });
  return getNearMissById(id);
}

export function deleteNearMiss(id: number): void {
  const db = getDb();
  db.prepare("DELETE FROM near_misses WHERE id = ?").run(id);
}

// =========================================================================
// MEETING MINUTES (NOTULENSI / SUMMARY MEETING) CRUD & SEED
// =========================================================================

function seedMeetingMinutesIfEmpty(db: Database.Database) {
  const cnt = (db.prepare("SELECT COUNT(*) as c FROM meeting_minutes").get() as { c: number }).c;
  if (cnt > 0) return;

  const sample: MeetingMinutesInput = {
    review_year: 2026,
    review_month: 11,
    shipping_line: "NYK LINE",
    company_name: "NYK Line Indonesia",
    title: "Shipping Line Performance Review NYK Line Indonesia for November 2026",
    meeting_date: "2026-12-09",
    meeting_day_label: "Rabu, 09 Desember 2026",
    start_time: "14:10 WIB",
    end_time: "16:10 WIB",
    location: "Limousin Meeting Room, Branch Jakarta",
    discussion_topic: "Shipping Line Performance Review NYK Line Indonesia for November 2026",
    status: "FINAL",
    attendees: [
      { nama: "Agus Edi Santoso", perwakilan: "PT Indonesia Kendaraan Terminal Tbk.", jabatan: "Branch Manager Jakarta" },
      { nama: "Dimas Cahyo Purdinanto", perwakilan: "PT Indonesia Kendaraan Terminal Tbk.", jabatan: "DBM Perencanaan dan Pengendalian" },
      { nama: "Taufik Ismail", perwakilan: "PT Indonesia Kendaraan Terminal Tbk.", jabatan: "Koord. Operasi Internasional" },
      { nama: "Reza Maulana", perwakilan: "PT Indonesia Kendaraan Terminal Tbk.", jabatan: "Koord. Group C Rendal" },
      { nama: "Ebta Praga Hidayat", perwakilan: "PT Indonesia Kendaraan Terminal Tbk.", jabatan: "Planner" },
      { nama: "Indra Lutfi Anando", perwakilan: "PT Indonesia Kendaraan Terminal Tbk.", jabatan: "Staff Planner" },
      { nama: "Ameliya", perwakilan: "PT Indonesia Kendaraan Terminal Tbk.", jabatan: "Internship" },
      { nama: "Dedy Chandra", perwakilan: "PT NYK Line Indonesia", jabatan: "Operasional" },
      { nama: "Bambang S.", perwakilan: "PT NYK Line Indonesia", jabatan: "Operasional" },
      { nama: "Igleysias", perwakilan: "PT NYK Line Indonesia", jabatan: "Operasional" },
      { nama: "Denis V.", perwakilan: "PT NYK Line Indonesia", jabatan: "Operasional" },
      { nama: "Patrick S.", perwakilan: "PT NYK Line Indonesia", jabatan: "" },
    ],
    sections: [
      {
        title: "Evaluasi Kinerja Operasional (November 2026)",
        kind: "eval",
        items: [
          {
            heading: "Aktivitas Kapal dan BOR",
            body: "Capaian November 2026 Total 20 kapal di IKT (NYK: 7 kapal), BOR di angka 58% (di bawah standar KSOP 70%). Kapal lain: K-Line (4), MOL (4), ECL (2), Glovis (1), dan others (2).",
          },
          {
            heading: "Ketepatan Waktu (Punctuality)",
            body: "Capaian November 2026 6 dari 7 kapal NYK on schedule, Neptune Leader mengalami delay (17 Nov 07.00 ke 18.00) akibat keterlambatan operasional di pelabuhan sebelumnya, berdampak pada penyesuaian ETA Dream Diamond ke 18 Nov.",
          },
          {
            heading: "Trafik & Market Share",
            body: "Capaian November 2026 18.965 unit (~50% dari total 38.258 unit IKT), Muatan tertinggi: Canopus Leader (3.974 unit). Bongkaran tertinggi: 1.212 unit. Produksi turun 28% YoY (Nov 2025: 24.268 unit) dan turun 13% MoM (Okt 2026: 21.346 unit).",
          },
          {
            heading: "Loading Rate (USH) & ETBT",
            body: "Capaian November 2026 Peony Leader 159 USH; Dream Diamond 124 unit/jam; ETBT mayoritas >40%, Target USH KSOP 143 (SLA PBM/BKJ 150). Peony Leader terpengaruh bongkaran MAFI (207 unit), Dream Diamond dominan alat berat & MAFI. Target ETBT KSOP 70% dinilai sulit dicapai karena mengacu pada standar peti kemas.",
          },
          {
            heading: "Realisasi YOR",
            body: "Capaian November 2026 Realisasi 35.144 unit (dari rencana 38.328 unit), Puncak YOR mencapai 88% di akhir bulan (standar KSOP 65%), namun tidak menghambat jadwal keberangkatan kapal.",
          },
        ],
      },
      {
        title: "Proyeksi & Mitigasi Operasional Desember 2026 (Periode Nataru)",
        kind: "projection",
        items: [
          {
            heading: "Tantangan Truck Ban & Lonjakan YOR",
            body: "Pembatasan operasional truk (truck ban) diprediksi berlaku penuh (full day tanpa window time) mulai 18 Desember 2026 hingga 9 Januari 2027. Dengan rencana kargo 34.641 unit, YOR diperkirakan mulai menanjak pada 17–18 Desember dan mencapai puncaknya pada 19–20 Desember hingga 103% (serta dibahas potensi risiko lonjakan lebih tinggi apabila pengiriman tertahan atau dimajukan).",
          },
          {
            heading: "Upaya Diskresi Maker",
            body: "ADM (Daihatsu) dan TAM tengah mengajukan diskresi rute melalui JORR 2 (Cibitung–Cilincing) agar pengiriman tetap berjalan dan kargo tidak menumpuk di terminal. Sementara itu, data pengiriman pasti dari TMMIN masih ditunggu karena terdapat selisih dengan data shipment.",
          },
          {
            heading: "Pemanfaatan Area Domestik",
            body: "Pengiriman maker besar untuk kargo domestik diperkirakan tutup pada 15 Desember. Area domestik (kapasitas ±3.900 unit) disiapkan sebagai opsi mitigasi/diskresi untuk menampung kargo ekspor apabila lapangan internasional penuh.",
          },
          {
            heading: "Kargo Long Stay (Potensi BTD)",
            body: "Terdapat unit impor yang sudah menginap 24 hari (6 hari lagi mencapai batas 30 hari / potensi Barang Tidak Dikuasai oleh Bea Cukai). Pemilik barang sudah diperingatkan dan unit ditargetkan mulai keluar paling lambat Jumat minggu berjalan.",
          },
          {
            heading: "Isu Pencatatan ETA & Keamanan Kapal",
            body: "Beberapa master kapal baru memilih menunggu di luar sebelum masuk ke pilot station karena alasan keamanan, sehingga tercatat seolah-olah delay. IKT tetap mengacu pada data PKK dan hasil rapat kapal sebagai standar pelaporan.",
          },
        ],
      },
      {
        title: "Temuan Lapangan (Findings) & Kondisi Fasilitas",
        kind: "findings",
        items: [
          {
            heading: "Keselamatan Shuttle Driver (Contraflow)",
            body: "Ditemukan pengemudi shuttle melawan arus di area lapangan. IKT telah melaksanakan kegiatan Yokoten (pengarahan ulang) untuk Personil Operasi Grup A dan akan melanjutkannya ke Grup B dan C.",
          },
          {
            heading: "Kepatuhan Rute Shuttle Kargo Dorong",
            body: "Shuttle dari tim eksternal/lain kedapatan tidak mengikuti rute yang berlaku sehingga memerlukan pemantauan lebih ketat.",
          },
          {
            heading: "Kondisi Permukaan Lapangan",
            body: "Area belakang menuju lapangan F terpantau bergelombang/rawan ambles saat mobilisasi kargo berdimensi atau bertonase besar, yang berisiko membuat lashing kendor.",
          },
          {
            heading: "Ruang Gerak Sempit",
            body: "Area stuffing yang penuh menyebabkan aktivitas mepet ke jalan dan tiang/kabel.",
          },
          {
            heading: "Drainase & Genangan Air",
            body: "Terjadi genangan air cukup dalam selama 1–2 jam saat hujan di area depan/samping gedung akibat saluran drainase kecil tidak optimal; perlu pembersihan segera, opsi penyedotan, dan perbaikan jangka panjang.",
          },
          {
            heading: "Pencahayaan & Keamanan Area",
            body: "Penerangan di samping/belakang gedung sangat kurang sehingga perlu penambahan lampu. Selain itu, ditemukan banyak anjing liar di area lapangan (diduga masuk dari area domestik).",
          },
        ],
      },
      {
        title: "Evaluasi Koordinasi Stevedoring vs Cargodoring",
        kind: "coordination",
        items: [
          {
            heading: "Perbedaan Pemahaman Ruang Lingkup",
            body: "Terdapat ketidaksinkronan antara pihak pelayaran, IKT, dan PBM (BKJ vs APS). Pelayaran menganggap stevedoring hanya dari kapal ke rampdoor/dermaga, sedangkan perjanjian IKT dengan mitra PBM menetapkan ruang lingkup hingga lapangan penumpukan (last point of rest).",
          },
          {
            heading: "Celah Informasi & Tanggung Jawab",
            body: "Pada praktiknya (contoh kasus kargo Wuling/Geely melalui logistik ECL yang menunjuk APS), serah terima antara dua PBM di sisi dermaga sering tidak terlaporkan ke shipping line maupun operasional terminal. Kondisi ini mengaburkan penanggung jawab apabila terjadi insiden dan menghambat pelacakan dokumen serta posisi kargo.",
          },
          {
            heading: "Rencana Perbaikan",
            body: "IKT akan meninjau ulang perjanjian (agreement) terkait kewenangan penunjukan PBM oleh pihak logistik (ECL) dan mempertegas batas tanggung jawab. Selain itu, sistem announcement sedang dikembangkan agar wajib mencantumkan pihak cargodoring yang ditunjuk.",
          },
        ],
      },
      {
        title: "Rencana Tindak Lanjut (Action Items)",
        kind: "action",
        items: [
          {
            heading: "Keselamatan Driver",
            body: "Rencana tindak lanjut: Melanjutkan sosialisasi (Yokoten) larangan contraflow untuk driver Grup B dan C.",
            pic: "Divisi Operasi & HSSE PT IKT Tbk",
            deadline: "2026-12-20",
            status: "IN PROGRESS",
          },
          {
            heading: "Koordinasi Muatan",
            body: "Rencana tindak lanjut: Menjadikan Pre-Ops Meeting sebagai agenda rutin untuk memetakan kesiapan kargo dan dokumen sebelum pemuatan, serta mengantisipasi double calling.",
            pic: "Tim RENDAL & PT NYK Line Indonesia",
            deadline: "2026-12-18",
            status: "IN PROGRESS",
          },
          {
            heading: "Pemantauan YOR & Nataru",
            body: "Rencana tindak lanjut: Mengumpulkan update jadwal pengiriman maker, memantau perkembangan izin JORR 2, dan menginformasikan kondisi lapangan harian pasca-15 Desember.",
            pic: "DBM Perencanaan & Pengendalian",
            deadline: "2026-12-15",
            status: "IN PROGRESS",
          },
          {
            heading: "Perbaikan Fasilitas",
            body: "Rencana tindak lanjut: Membuat tabel evaluasi temuan lapangan yang dilengkapi kolom tindak lanjut dan timeline penyelesaian (drainase, pencahayaan, elevasi jalan, dan penanganan anjing liar) untuk ditinjau pada rapat berikutnya.",
            pic: "Divisi Fasilitas & Pemeliharaan PT IKT Tbk",
            deadline: "2026-12-30",
            status: "OPEN",
          },
          {
            heading: "Tata Kelola PBM",
            body: "Meninjau ulang kontrak stevedoring/cargodoring (BKJ, APS, ECL) serta menerapkan kolom wajib input cargodoring di sistem announcement.",
            pic: "Manajemen Operasi & Komersial PT IKT Tbk",
            deadline: "2026-12-31",
            status: "OPEN",
          },
        ],
      },
    ],
    doc_photos: [],
    attachment_photos: [],
  };

  db.prepare(`
    INSERT INTO meeting_minutes (
      review_year, review_month, shipping_line, company_name, title,
      meeting_date, meeting_day_label, start_time, end_time, location,
      discussion_topic, attendees_json, sections_json, doc_photos_json,
      attachment_photos_json, status
    ) VALUES (
      @review_year, @review_month, @shipping_line, @company_name, @title,
      @meeting_date, @meeting_day_label, @start_time, @end_time, @location,
      @discussion_topic, @attendees_json, @sections_json, @doc_photos_json,
      @attachment_photos_json, @status
    )
  `).run({
    ...sample,
    attendees_json: JSON.stringify(sample.attendees),
    sections_json: JSON.stringify(sample.sections),
    doc_photos_json: JSON.stringify(sample.doc_photos),
    attachment_photos_json: JSON.stringify(sample.attachment_photos),
  });
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  try {
    return JSON.parse(String(raw || "")) as T;
  } catch {
    return fallback;
  }
}

function hydrateMeetingMinutes(row: Record<string, unknown>): MeetingMinutesRecord {
  return {
    id: Number(row.id),
    review_year: Number(row.review_year),
    review_month: Number(row.review_month),
    shipping_line: String(row.shipping_line || "NYK LINE"),
    company_name: String(row.company_name || ""),
    title: String(row.title || ""),
    meeting_date: String(row.meeting_date || ""),
    meeting_day_label: String(row.meeting_day_label || ""),
    start_time: String(row.start_time || ""),
    end_time: String(row.end_time || ""),
    location: String(row.location || ""),
    discussion_topic: String(row.discussion_topic || ""),
    attendees: safeJsonParse(row.attendees_json, []),
    sections: safeJsonParse(row.sections_json, []),
    doc_photos: safeJsonParse(row.doc_photos_json, []),
    attachment_photos: safeJsonParse(row.attachment_photos_json, []),
    status: String(row.status || "FINAL") === "DRAFT" ? "DRAFT" : "FINAL",
    updated_at: String(row.updated_at || ""),
  };
}

export function listMeetingMinutes(year?: number, month?: number): MeetingMinutesRecord[] {
  const db = getDb();
  let rows: Record<string, unknown>[];
  if (year && month) {
    rows = db
      .prepare(
        `SELECT * FROM meeting_minutes
         WHERE review_year = ? AND review_month = ?
         ORDER BY meeting_date DESC, id DESC`
      )
      .all(year, month) as Record<string, unknown>[];
  } else if (year) {
    rows = db
      .prepare(
        `SELECT * FROM meeting_minutes
         WHERE review_year = ?
         ORDER BY review_month DESC, meeting_date DESC, id DESC`
      )
      .all(year) as Record<string, unknown>[];
  } else {
    rows = db
      .prepare(
        `SELECT * FROM meeting_minutes
         ORDER BY review_year DESC, review_month DESC, meeting_date DESC, id DESC`
      )
      .all() as Record<string, unknown>[];
  }
  return rows.map(hydrateMeetingMinutes);
}

export function getMeetingMinutesById(id: number): MeetingMinutesRecord | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM meeting_minutes WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? hydrateMeetingMinutes(row) : null;
}

export function createMeetingMinutes(input: MeetingMinutesInput): MeetingMinutesRecord {
  const db = getDb();
  const info = db
    .prepare(`
      INSERT INTO meeting_minutes (
        review_year, review_month, shipping_line, company_name, title,
        meeting_date, meeting_day_label, start_time, end_time, location,
        discussion_topic, attendees_json, sections_json, doc_photos_json,
        attachment_photos_json, status
      ) VALUES (
        @review_year, @review_month, @shipping_line, @company_name, @title,
        @meeting_date, @meeting_day_label, @start_time, @end_time, @location,
        @discussion_topic, @attendees_json, @sections_json, @doc_photos_json,
        @attachment_photos_json, @status
      )
    `)
    .run({
      ...input,
      attendees_json: JSON.stringify(input.attendees || []),
      sections_json: JSON.stringify(input.sections || []),
      doc_photos_json: JSON.stringify(input.doc_photos || []),
      attachment_photos_json: JSON.stringify(input.attachment_photos || []),
    });
  return getMeetingMinutesById(Number(info.lastInsertRowid))!;
}

export function updateMeetingMinutes(
  id: number,
  patch: Partial<MeetingMinutesInput>
): MeetingMinutesRecord | null {
  const existing = getMeetingMinutesById(id);
  if (!existing) return null;
  const merged: MeetingMinutesInput = {
    ...existing,
    ...patch,
    attendees: patch.attendees ?? existing.attendees,
    sections: patch.sections ?? existing.sections,
    doc_photos: patch.doc_photos ?? existing.doc_photos,
    attachment_photos: patch.attachment_photos ?? existing.attachment_photos,
  };
  const db = getDb();
  db.prepare(`
    UPDATE meeting_minutes SET
      review_year = @review_year, review_month = @review_month,
      shipping_line = @shipping_line, company_name = @company_name,
      title = @title, meeting_date = @meeting_date,
      meeting_day_label = @meeting_day_label, start_time = @start_time,
      end_time = @end_time, location = @location,
      discussion_topic = @discussion_topic,
      attendees_json = @attendees_json, sections_json = @sections_json,
      doc_photos_json = @doc_photos_json,
      attachment_photos_json = @attachment_photos_json,
      status = @status, updated_at = datetime('now')
    WHERE id = @id
  `).run({
    ...merged,
    id,
    attendees_json: JSON.stringify(merged.attendees || []),
    sections_json: JSON.stringify(merged.sections || []),
    doc_photos_json: JSON.stringify(merged.doc_photos || []),
    attachment_photos_json: JSON.stringify(merged.attachment_photos || []),
  });
  return getMeetingMinutesById(id);
}

export function deleteMeetingMinutes(id: number): void {
  const db = getDb();
  db.prepare("DELETE FROM meeting_minutes WHERE id = ?").run(id);
}

// ============================================================================
// STUDIO PPT DRAFTS (AUTO-SAVE + NAMED MULTI-DRAFT PERSISTENCE)
// ============================================================================

function hydratePptDraft(row: Record<string, unknown>): PptDraftRecord {
  let payload = {} as PptDraftPayload;
  try {
    payload = JSON.parse(String(row.payload_json || "{}")) as PptDraftPayload;
  } catch {
    payload = {} as PptDraftPayload;
  }
  return {
    id: Number(row.id),
    name: String(row.name || "Draft PPT"),
    period_year: Number(row.period_year),
    period_month: Number(row.period_month),
    shipping_line: String(row.shipping_line || "NYK LINE"),
    theme_id: String(row.theme_id || "ocean"),
    slide_count: Number(row.slide_count || 10),
    is_autosave: Number(row.is_autosave || 0),
    payload,
    updated_at: String(row.updated_at || ""),
  };
}

export function listPptDrafts(year?: number, month?: number): PptDraftRecord[] {
  const db = getDb();
  let rows: Record<string, unknown>[];
  if (year && month) {
    rows = db
      .prepare(
        "SELECT * FROM ppt_drafts WHERE period_year = ? AND period_month = ? ORDER BY is_autosave ASC, updated_at DESC, id DESC"
      )
      .all(year, month) as Record<string, unknown>[];
  } else {
    rows = db
      .prepare(
        "SELECT * FROM ppt_drafts ORDER BY is_autosave ASC, updated_at DESC, id DESC"
      )
      .all() as Record<string, unknown>[];
  }
  return rows.map(hydratePptDraft);
}

export function getPptDraftById(id: number): PptDraftRecord | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM ppt_drafts WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? hydratePptDraft(row) : null;
}

export function getAutosavePptDraft(year: number, month: number): PptDraftRecord | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT * FROM ppt_drafts WHERE is_autosave = 1 AND period_year = ? AND period_month = ? ORDER BY updated_at DESC LIMIT 1"
    )
    .get(year, month) as Record<string, unknown> | undefined;
  return row ? hydratePptDraft(row) : null;
}

export function upsertAutosavePptDraft(input: {
  period_year: number;
  period_month: number;
  shipping_line: string;
  theme_id: string;
  slide_count: number;
  payload: PptDraftPayload;
}): PptDraftRecord {
  const db = getDb();
  const existing = getAutosavePptDraft(input.period_year, input.period_month);
  const name = `Auto-Save (${input.shipping_line})`;
  if (existing) {
    db.prepare(`
      UPDATE ppt_drafts SET
        name = @name,
        shipping_line = @shipping_line,
        theme_id = @theme_id,
        slide_count = @slide_count,
        payload_json = @payload_json,
        updated_at = datetime('now')
      WHERE id = @id
    `).run({
      id: existing.id,
      name,
      shipping_line: input.shipping_line,
      theme_id: input.theme_id,
      slide_count: input.slide_count,
      payload_json: JSON.stringify(input.payload),
    });
    return getPptDraftById(existing.id)!;
  }
  const info = db
    .prepare(`
      INSERT INTO ppt_drafts (
        name, period_year, period_month, shipping_line, theme_id, slide_count, is_autosave, payload_json
      ) VALUES (
        @name, @period_year, @period_month, @shipping_line, @theme_id, @slide_count, 1, @payload_json
      )
    `)
    .run({
      name,
      period_year: input.period_year,
      period_month: input.period_month,
      shipping_line: input.shipping_line,
      theme_id: input.theme_id,
      slide_count: input.slide_count,
      payload_json: JSON.stringify(input.payload),
    });
  return getPptDraftById(Number(info.lastInsertRowid))!;
}

export function createPptDraft(input: {
  name: string;
  period_year: number;
  period_month: number;
  shipping_line: string;
  theme_id: string;
  slide_count: number;
  payload: PptDraftPayload;
}): PptDraftRecord {
  const db = getDb();
  const info = db
    .prepare(`
      INSERT INTO ppt_drafts (
        name, period_year, period_month, shipping_line, theme_id, slide_count, is_autosave, payload_json
      ) VALUES (
        @name, @period_year, @period_month, @shipping_line, @theme_id, @slide_count, 0, @payload_json
      )
    `)
    .run({
      name: input.name,
      period_year: input.period_year,
      period_month: input.period_month,
      shipping_line: input.shipping_line,
      theme_id: input.theme_id,
      slide_count: input.slide_count,
      payload_json: JSON.stringify(input.payload),
    });
  return getPptDraftById(Number(info.lastInsertRowid))!;
}

export function updatePptDraft(
  id: number,
  patch: Partial<{
    name: string;
    period_year: number;
    period_month: number;
    shipping_line: string;
    theme_id: string;
    slide_count: number;
    payload: PptDraftPayload;
  }>
): PptDraftRecord | null {
  const existing = getPptDraftById(id);
  if (!existing) return null;
  const db = getDb();
  db.prepare(`
    UPDATE ppt_drafts SET
      name = @name,
      period_year = @period_year,
      period_month = @period_month,
      shipping_line = @shipping_line,
      theme_id = @theme_id,
      slide_count = @slide_count,
      payload_json = @payload_json,
      updated_at = datetime('now')
    WHERE id = @id
  `).run({
    id,
    name: patch.name ?? existing.name,
    period_year: patch.period_year ?? existing.period_year,
    period_month: patch.period_month ?? existing.period_month,
    shipping_line: patch.shipping_line ?? existing.shipping_line,
    theme_id: patch.theme_id ?? existing.theme_id,
    slide_count: patch.slide_count ?? existing.slide_count,
    payload_json: JSON.stringify(patch.payload ?? existing.payload),
  });
  return getPptDraftById(id);
}

export function deletePptDraft(id: number): void {
  const db = getDb();
  db.prepare("DELETE FROM ppt_drafts WHERE id = ?").run(id);
}


