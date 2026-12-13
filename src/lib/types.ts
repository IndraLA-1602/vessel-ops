export type UserRole = "admin" | "operator" | "viewer";

export interface UserSession {
  id: number;
  username: string;
  full_name: string;
  role: UserRole;
}

export interface UserRecord extends UserSession {
  active: number;
  created_at: string;
}

export interface MasterVessel {
  id: number;
  name: string;
  shipping_line: string;
  shipping_agent: string;
  loa: number;
  gt: number;
  berth_side: string;
  start_kade: number;
  updated_at?: string;
}

export interface MasterActivity {
  id: number;
  name: string;
  type: "IT" | "NOT" | "OPERATION";
  counted: boolean;
}

export interface MasterStatus {
  id: number;
  category: "SANDAR" | "TOLAK";
  name: string;
  sort_order: number;
}

export interface ShippingLineGroup {
  id: number;
  shipping_line: string;
  flag_group: string;
  ksop_target: number;
}

export interface VesselActivityLog {
  id?: number;
  vessel_call_id?: number;
  seq: number;
  start_date: string | null;
  start_time: string | null;
  end_date: string | null;
  end_time: string | null;
  activity_name: string;
  // Computed fields
  activity_type?: string;
  counted?: boolean;
  duration_minutes?: number;
}

export interface VesselDocument {
  id?: number;
  vessel_call_id?: number;
  maker: string;
  npe_time: string;
  vin_list_time: string;
  remarks: string;
}

export interface VesselCallInput {
  id?: number;
  period_year: number;
  period_month: number;
  meeting_date: string | null;
  realization_date: string | null;
  vessel_name: string;
  voyage: string;
  shipping_line: string;
  shipping_agent: string;
  loa: number;
  gt: number;
  // Plan schedule
  eta_month_date: string | null;
  eta_month_time: string | null;
  eta_2w_date: string | null;
  eta_2w_time: string | null;
  eta_date: string | null;
  eta_time: string | null;
  eta_daily_date: string | null;
  eta_daily_time: string | null;
  etb_date: string | null;
  etb_time: string | null;
  ets_date: string | null;
  ets_time: string | null;
  etc_date: string | null;
  etc_time: string | null;
  etd_date: string | null;
  etd_time: string | null;
  rpkop_date: string | null;
  rpkop_time: string | null;
  // Actual schedule
  ata_date: string | null;
  ata_time: string | null;
  atb_date: string | null;
  atb_time: string | null;
  ats_date: string | null;
  ats_time: string | null;
  atc_date: string | null;
  atc_time: string | null;
  atd_date: string | null;
  atd_time: string | null;
  // Berth & operations
  berth_name: string;
  berth_side: string;
  start_kade: number;
  end_kade: number;
  ex_vessel: string;
  stevedoring: string;
  gang_count: string;
  equip_truck: string;
  equip_lowbed: string;
  equip_forklift: string;
  equip_tug_master: string;
  // Status & port
  status_sandar: string;
  status_tolak: string;
  status_sandar_internal: string;
  remarks: string;
  port_origin: string;
  port_destination: string;
  // Plan cargo (7 categories)
  plan_disc_cbu: number;
  plan_load_cbu: number;
  plan_disc_truck: number;
  plan_load_truck: number;
  plan_disc_hh: number;
  plan_load_hh: number;
  plan_disc_part: number;
  plan_load_part: number;
  plan_disc_unitized: number;
  plan_load_unitized: number;
  plan_disc_motor: number;
  plan_load_motor: number;
  plan_disc_maffi: number;
  plan_load_maffi: number;
  // Actual cargo (7 categories)
  act_disc_cbu: number;
  act_load_cbu: number;
  act_disc_truck: number;
  act_load_truck: number;
  act_disc_hh: number;
  act_load_hh: number;
  act_disc_part: number;
  act_load_part: number;
  act_disc_unitized: number;
  act_load_unitized: number;
  act_disc_motor: number;
  act_load_motor: number;
  act_disc_maffi: number;
  act_load_maffi: number;
  // Child lists
  activities?: VesselActivityLog[];
  documents?: VesselDocument[];
}

export interface ComputedVesselKPI {
  plan_disc_total: number;
  plan_load_total: number;
  plan_grand_total: number;
  act_disc_total: number;
  act_load_total: number;
  act_grand_total: number;
  tot_cbu: number;
  tot_truck: number;
  tot_hh: number;
  tot_part: number;
  tot_unitized: number;
  tot_motor: number;
  tot_maffi: number;
  bt_minutes: number;
  not_it_minutes: number;
  et_minutes: number;
  et_bt_ratio: number; // 0..1
  ush: number; // units per ship hour
  bor: number; // 0..1
  flag_group: string;
  ksop_target: number;
}

export interface VesselCallWithKPI extends VesselCallInput {
  id: number;
  sheet_label: string;
  created_by: string | null;
  updated_at: string;
  activities: VesselActivityLog[];
  documents: VesselDocument[];
  kpi: ComputedVesselKPI;
}

export const MAJOR_LINE_GROUPS = [
  "E C L",
  "GLOVIS",
  "K LINE",
  "M O L",
  "NYK LINE",
  "W W O",
  "OTHERS",
] as const;

export const CARGO_CATEGORIES = [
  { key: "cbu", label: "MOBIL (CBU)", short: "CBU" },
  { key: "truck", label: "TRUK / BUS", short: "TRUK" },
  { key: "hh", label: "ALAT BERAT (HH)", short: "HH" },
  { key: "part", label: "SPARE PART", short: "PART" },
  { key: "unitized", label: "UNITIZED CARGO", short: "UNITIZED" },
  { key: "motor", label: "MOTOR", short: "MOTOR" },
  { key: "maffi", label: "MAFFI", short: "MAFFI" },
] as const;

export const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export const NEAR_MISS_STAGES = [
  { step: 1, label: "Dilaporkan", desc: "Laporan masuk dari Pelayaran / Rapat Bulanan" },
  { step: 2, label: "Verifikasi PT IKT", desc: "Diterima & diverifikasi Tim HSSE / RENDAL PT IKT Tbk" },
  { step: 3, label: "Investigasi & RCA", desc: "Analisa akar masalah & penetapan PIC / SLA" },
  { step: 4, label: "Tindak Lanjut", desc: "Eksekusi perbaikan / Yokoten di lapangan" },
  { step: 5, label: "Selesai (Closed)", desc: "Terverifikasi tuntas + Berita Acara PT IKT Tbk" },
] as const;

export interface NearMissTimelineEvent {
  dt: string;
  actor: string;
  status: "OPEN" | "IN PROGRESS" | "CLOSED";
  note: string;
}

export interface NearMissInput {
  period_year: number;
  period_month: number;
  code: string;
  vessel_name: string;
  voyage: string;
  shipping_line: string;
  period_text: string;
  reported_date: string;
  ld_area: string;
  category: string;
  by_whom: string;
  found_by: string;
  description: string;
  comment: string;
  status: "OPEN" | "IN PROGRESS" | "CLOSED";
  followup_stage?: number; // 1..5
  constraint_note?: string; // kendala tindak lanjut jika ada
  ikt_division: string;
  ikt_pic: string;
  sla_date: string;
  closed_date: string;
  report_no: string;
  root_cause: string;
  corrective_action: string;
  preventive_action: string;
  before_photo: string;
  after_photo: string;
  timeline: NearMissTimelineEvent[];
}

export interface NearMissRecord extends NearMissInput {
  id: number;
  followup_stage: number;
  constraint_note: string;
  updated_at: string;
}

export interface PptInfoSlide {
  id: number;
  title: string;
  subtitle: string;
  followUp: string;
  photos: string[];
  photoNotes?: string[]; // Individual notes under Photo #1, #2, #3
}

export interface PptDraftPayload {
  activeSlide?: number;
  themeId: string;
  lineGroup: string;
  companyDisplayName: string;
  borKsopTarget: number;
  ushKsopTarget: number;
  etBtKsopTarget: number;
  yorKsopTarget: number;
  prevYearTotal: string;
  prevMonthTotal: string;
  yorRealStr: string;
  yorPredStr: string;
  yorRealPlan: number;
  yorRealActual: number;
  yorPredPlan: number;
  notesSlide3: string;
  notesSlide4: string;
  notesSlide5: string;
  notesSlide6: string;
  notesSlide7: string;
  closingText: string;
  logoDanantaraData: string;
  logoPelindoData: string;
  shipImageData: string;
  qrImageData: string;
  infoSlides: PptInfoSlide[];
}

export interface PptDraftRecord {
  id: number;
  name: string;
  period_year: number;
  period_month: number;
  shipping_line: string;
  theme_id: string;
  slide_count: number;
  is_autosave: number;
  payload: PptDraftPayload;
  updated_at: string;
}

export const NEARMISS_CATEGORIES = [
  "Safety Yard Condition",
  "Safety Equipment",
  "Safety Behavior",
  "Operational",
  "Infrastructure",
  "Environmental",
] as const;

export const NEARMISS_BY_WHOM = [
  "IKT",
  "BKJ / Driver",
  "BKJ / Leader",
  "BKJ / Foreman",
  "BKJ / Coordinator",
  "BKJ / Checker",
  "Other/Cargo Dooring PIC",
  "Other/Yard",
  "Others / Ship Crew",
] as const;

export const IKT_DIVISIONS = [
  "Divisi Operasi & HSSE PT IKT Tbk",
  "Divisi Fasilitas & Pemeliharaan PT IKT Tbk",
  "Divisi Pengamanan & K3 PT IKT Tbk",
  "Divisi Perencanaan & Pengendalian (RENDAL) PT IKT Tbk",
] as const;

export interface MeetingAttendee {
  nama: string;
  perwakilan: string;
  jabatan: string;
}

export interface MeetingSubItem {
  heading: string;
  body: string;
  pic?: string;
  deadline?: string;
  status?: "OPEN" | "IN PROGRESS" | "DONE";
}

export interface MeetingSection {
  title: string;
  kind?: "eval" | "projection" | "findings" | "coordination" | "action" | "custom";
  items: MeetingSubItem[];
}

export interface MeetingPhoto {
  caption: string;
  data: string;
}

export interface MeetingMinutesInput {
  review_year: number;
  review_month: number;
  shipping_line: string;
  company_name: string;
  title: string;
  meeting_date: string;
  meeting_day_label: string;
  start_time: string;
  end_time: string;
  location: string;
  discussion_topic: string;
  attendees: MeetingAttendee[];
  sections: MeetingSection[];
  doc_photos: MeetingPhoto[];
  attachment_photos: MeetingPhoto[];
  status: "DRAFT" | "FINAL";
}

export interface MeetingMinutesRecord extends MeetingMinutesInput {
  id: number;
  updated_at: string;
}

export const DEFAULT_IKT_ATTENDEES: MeetingAttendee[] = [
  { nama: "Agus Edi Santoso", perwakilan: "PT Indonesia Kendaraan Terminal Tbk.", jabatan: "Branch Manager Jakarta" },
  { nama: "Dimas Cahyo Purdinanto", perwakilan: "PT Indonesia Kendaraan Terminal Tbk.", jabatan: "DBM Perencanaan dan Pengendalian" },
  { nama: "Taufik Ismail", perwakilan: "PT Indonesia Kendaraan Terminal Tbk.", jabatan: "Koord. Operasi Internasional" },
  { nama: "Reza Maulana", perwakilan: "PT Indonesia Kendaraan Terminal Tbk.", jabatan: "Koord. Group C Rendal" },
  { nama: "Ebta Praga Hidayat", perwakilan: "PT Indonesia Kendaraan Terminal Tbk.", jabatan: "Planner" },
  { nama: "Indra Lutfi Anando", perwakilan: "PT Indonesia Kendaraan Terminal Tbk.", jabatan: "Staff Planner" },
];


