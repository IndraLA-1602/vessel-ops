import {
  ComputedVesselKPI,
  MAJOR_LINE_GROUPS,
  MasterActivity,
  ShippingLineGroup,
  VesselActivityLog,
  VesselCallInput,
  VesselCallWithKPI,
} from "./types";

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/**
 * Computes duration in minutes between (startDate, startTime) and (endDate, endTime).
 * Mirrors Excel's cross-day formula: IF(AE=Y, AH-AB, ((AE-Y)-AB)+AH).
 */
export function diffMinutes(
  startDate: string | null | undefined,
  startTime: string | null | undefined,
  endDate: string | null | undefined,
  endTime: string | null | undefined
): number {
  if (!startDate || !startTime || !endDate || !endTime) return 0;
  const s = parseDateTime(startDate, startTime);
  const e = parseDateTime(endDate, endTime);
  if (s === null || e === null) return 0;
  const mins = Math.round((e - s) / 60000);
  return mins > 0 ? mins : 0;
}

function parseDateTime(dateStr: string, timeStr: string): number | null {
  const dMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  const tMatch = /^(\d{1,2}):(\d{2})/.exec(timeStr.trim());
  if (!dMatch || !tMatch) return null;
  const y = Number(dMatch[1]);
  const m = Number(dMatch[2]) - 1;
  const d = Number(dMatch[3]);
  const hh = Number(tMatch[1]);
  const mm = Number(tMatch[2]);
  return Date.UTC(y, m, d, hh, mm, 0);
}

export function formatDurationHM(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatPercent(ratio: number, decimals = 1): string {
  return `${(ratio * 100).toFixed(decimals)}%`;
}

export function sanitizeSheetName(vesselName: string, voyage: string): string {
  const base = vesselName.replace(/^MV\.\s*/i, "").trim();
  const combined = voyage ? `${base}. ${voyage}` : base;
  // Excel forbids : \ / ? * [ ] and max length 31
  return combined.replace(/[:\\/?*\[\]]/g, " ").replace(/\s+/g, " ").trim().slice(0, 31);
}

export function computeActivityLogs(
  logs: VesselActivityLog[],
  activityMap: Map<string, MasterActivity>
): { enriched: VesselActivityLog[]; notItMinutes: number } {
  let notItMinutes = 0;
  const enriched = logs.map((log, idx) => {
    const def = activityMap.get(log.activity_name.trim().toUpperCase());
    const counted = def ? def.counted : false;
    const rawMins = diffMinutes(log.start_date, log.start_time, log.end_date, log.end_time);
    const countedMins = counted ? rawMins : 0;
    notItMinutes += countedMins;
    return {
      ...log,
      seq: idx + 1,
      activity_type: def ? def.type : "OPERATION",
      counted,
      duration_minutes: countedMins,
    };
  });
  return { enriched, notItMinutes };
}

export function resolveLineGroup(
  shippingLine: string,
  groupMap: Map<string, ShippingLineGroup>
): { flag_group: string; ksop_target: number } {
  const key = (shippingLine || "").trim().toUpperCase();
  const found = groupMap.get(key);
  if (found) {
    return { flag_group: found.flag_group, ksop_target: found.ksop_target || 140 };
  }
  // Direct match against major groups
  for (const g of MAJOR_LINE_GROUPS) {
    if (g.toUpperCase() === key) return { flag_group: g, ksop_target: 140 };
  }
  return { flag_group: "OTHERS", ksop_target: 140 };
}

export function computeVesselKPI(
  vessel: VesselCallInput,
  activityMap: Map<string, MasterActivity>,
  groupMap: Map<string, ShippingLineGroup>
): { kpi: ComputedVesselKPI; enrichedLogs: VesselActivityLog[] } {
  const n = (v: number | undefined | null) => (Number.isFinite(Number(v)) ? Number(v) : 0);

  const plan_disc_total =
    n(vessel.plan_disc_cbu) +
    n(vessel.plan_disc_truck) +
    n(vessel.plan_disc_hh) +
    n(vessel.plan_disc_part) +
    n(vessel.plan_disc_unitized) +
    n(vessel.plan_disc_motor) +
    n(vessel.plan_disc_maffi);

  const plan_load_total =
    n(vessel.plan_load_cbu) +
    n(vessel.plan_load_truck) +
    n(vessel.plan_load_hh) +
    n(vessel.plan_load_part) +
    n(vessel.plan_load_unitized) +
    n(vessel.plan_load_motor) +
    n(vessel.plan_load_maffi);

  const act_disc_total =
    n(vessel.act_disc_cbu) +
    n(vessel.act_disc_truck) +
    n(vessel.act_disc_hh) +
    n(vessel.act_disc_part) +
    n(vessel.act_disc_unitized) +
    n(vessel.act_disc_motor) +
    n(vessel.act_disc_maffi);

  const act_load_total =
    n(vessel.act_load_cbu) +
    n(vessel.act_load_truck) +
    n(vessel.act_load_hh) +
    n(vessel.act_load_part) +
    n(vessel.act_load_unitized) +
    n(vessel.act_load_motor) +
    n(vessel.act_load_maffi);

  const act_grand_total = act_disc_total + act_load_total;

  const { enriched: enrichedLogs, notItMinutes } = computeActivityLogs(
    vessel.activities || [],
    activityMap
  );

  const bt_minutes = diffMinutes(vessel.atb_date, vessel.atb_time, vessel.atd_date, vessel.atd_time);
  const et_minutes = Math.max(0, bt_minutes - notItMinutes);
  const et_bt_ratio = bt_minutes > 0 ? et_minutes / bt_minutes : 0;
  const ush = et_minutes > 0 ? act_grand_total / (et_minutes / 60) : 0;

  const days = getDaysInMonth(vessel.period_year, vessel.period_month);
  const monthMinutes = days * 24 * 60;
  const bor = monthMinutes > 0 ? bt_minutes / monthMinutes : 0;

  const { flag_group, ksop_target } = resolveLineGroup(vessel.shipping_line, groupMap);

  return {
    enrichedLogs,
    kpi: {
      plan_disc_total,
      plan_load_total,
      plan_grand_total: plan_disc_total + plan_load_total,
      act_disc_total,
      act_load_total,
      act_grand_total,
      tot_cbu: n(vessel.act_disc_cbu) + n(vessel.act_load_cbu),
      tot_truck: n(vessel.act_disc_truck) + n(vessel.act_load_truck),
      tot_hh: n(vessel.act_disc_hh) + n(vessel.act_load_hh),
      tot_part: n(vessel.act_disc_part) + n(vessel.act_load_part),
      tot_unitized: n(vessel.act_disc_unitized) + n(vessel.act_load_unitized),
      tot_motor: n(vessel.act_disc_motor) + n(vessel.act_load_motor),
      tot_maffi: n(vessel.act_disc_maffi) + n(vessel.act_load_maffi),
      bt_minutes,
      not_it_minutes: notItMinutes,
      et_minutes,
      et_bt_ratio,
      ush,
      bor,
      flag_group,
      ksop_target,
    },
  };
}

export interface PeriodSummaryTotals {
  count: number;
  loa: number;
  gt: number;
  disc_cbu: number;
  disc_truck: number;
  disc_hh: number;
  disc_part: number;
  disc_unitized: number;
  disc_motor: number;
  disc_maffi: number;
  disc_total: number;
  load_cbu: number;
  load_truck: number;
  load_hh: number;
  load_part: number;
  load_unitized: number;
  load_motor: number;
  load_maffi: number;
  load_total: number;
  tot_cbu: number;
  tot_truck: number;
  tot_hh: number;
  tot_part: number;
  tot_unitized: number;
  tot_motor: number;
  tot_maffi: number;
  grand_total: number;
  bt_minutes: number;
  et_minutes: number;
  not_it_minutes: number;
  avg_et_bt: number;
  avg_ush: number;
  total_bor: number;
}

export function aggregateVessels(vessels: VesselCallWithKPI[]): {
  totals: PeriodSummaryTotals;
  averages: PeriodSummaryTotals;
} {
  const count = vessels.length;
  const totals: PeriodSummaryTotals = {
    count,
    loa: 0,
    gt: 0,
    disc_cbu: 0,
    disc_truck: 0,
    disc_hh: 0,
    disc_part: 0,
    disc_unitized: 0,
    disc_motor: 0,
    disc_maffi: 0,
    disc_total: 0,
    load_cbu: 0,
    load_truck: 0,
    load_hh: 0,
    load_part: 0,
    load_unitized: 0,
    load_motor: 0,
    load_maffi: 0,
    load_total: 0,
    tot_cbu: 0,
    tot_truck: 0,
    tot_hh: 0,
    tot_part: 0,
    tot_unitized: 0,
    tot_motor: 0,
    tot_maffi: 0,
    grand_total: 0,
    bt_minutes: 0,
    et_minutes: 0,
    not_it_minutes: 0,
    avg_et_bt: 0,
    avg_ush: 0,
    total_bor: 0,
  };

  let sumEtBt = 0;
  let sumUsh = 0;

  for (const v of vessels) {
    totals.loa += v.loa || 0;
    totals.gt += v.gt || 0;
    totals.disc_cbu += v.act_disc_cbu || 0;
    totals.disc_truck += v.act_disc_truck || 0;
    totals.disc_hh += v.act_disc_hh || 0;
    totals.disc_part += v.act_disc_part || 0;
    totals.disc_unitized += v.act_disc_unitized || 0;
    totals.disc_motor += v.act_disc_motor || 0;
    totals.disc_maffi += v.act_disc_maffi || 0;
    totals.disc_total += v.kpi.act_disc_total;

    totals.load_cbu += v.act_load_cbu || 0;
    totals.load_truck += v.act_load_truck || 0;
    totals.load_hh += v.act_load_hh || 0;
    totals.load_part += v.act_load_part || 0;
    totals.load_unitized += v.act_load_unitized || 0;
    totals.load_motor += v.act_load_motor || 0;
    totals.load_maffi += v.act_load_maffi || 0;
    totals.load_total += v.kpi.act_load_total;

    totals.tot_cbu += v.kpi.tot_cbu;
    totals.tot_truck += v.kpi.tot_truck;
    totals.tot_hh += v.kpi.tot_hh;
    totals.tot_part += v.kpi.tot_part;
    totals.tot_unitized += v.kpi.tot_unitized;
    totals.tot_motor += v.kpi.tot_motor;
    totals.tot_maffi += v.kpi.tot_maffi;
    totals.grand_total += v.kpi.act_grand_total;

    totals.bt_minutes += v.kpi.bt_minutes;
    totals.et_minutes += v.kpi.et_minutes;
    totals.not_it_minutes += v.kpi.not_it_minutes;
    sumEtBt += v.kpi.et_bt_ratio;
    sumUsh += v.kpi.ush;
    totals.total_bor += v.kpi.bor;
  }

  totals.avg_et_bt = count > 0 ? sumEtBt / count : 0;
  totals.avg_ush = count > 0 ? sumUsh / count : 0;

  const d = count > 0 ? count : 1;
  const averages: PeriodSummaryTotals = {
    count,
    loa: totals.loa / d,
    gt: totals.gt / d,
    disc_cbu: totals.disc_cbu / d,
    disc_truck: totals.disc_truck / d,
    disc_hh: totals.disc_hh / d,
    disc_part: totals.disc_part / d,
    disc_unitized: totals.disc_unitized / d,
    disc_motor: totals.disc_motor / d,
    disc_maffi: totals.disc_maffi / d,
    disc_total: totals.disc_total / d,
    load_cbu: totals.load_cbu / d,
    load_truck: totals.load_truck / d,
    load_hh: totals.load_hh / d,
    load_part: totals.load_part / d,
    load_unitized: totals.load_unitized / d,
    load_motor: totals.load_motor / d,
    load_maffi: totals.load_maffi / d,
    load_total: totals.load_total / d,
    tot_cbu: totals.tot_cbu / d,
    tot_truck: totals.tot_truck / d,
    tot_hh: totals.tot_hh / d,
    tot_part: totals.tot_part / d,
    tot_unitized: totals.tot_unitized / d,
    tot_motor: totals.tot_motor / d,
    tot_maffi: totals.tot_maffi / d,
    grand_total: totals.grand_total / d,
    bt_minutes: totals.bt_minutes / d,
    et_minutes: totals.et_minutes / d,
    not_it_minutes: totals.not_it_minutes / d,
    avg_et_bt: totals.avg_et_bt,
    avg_ush: totals.avg_ush,
    total_bor: totals.total_bor / d,
  };

  return { totals, averages };
}
