import {
  aggregateVessels,
  getDaysInMonth,
  PeriodSummaryTotals,
} from "./kpi";
import {
  getDb,
  getMasterReferenceMaps,
  listAvailablePeriods,
  listVesselCallsWithKPI,
} from "./db";
import { MAJOR_LINE_GROUPS, VesselCallWithKPI } from "./types";

export interface LineGroupBreakdown {
  group: string;
  ksop_target: number;
  vessels: VesselCallWithKPI[];
  totals: PeriodSummaryTotals;
  averages: PeriodSummaryTotals;
  sandar_counts: Record<string, number>;
  tolak_counts: Record<string, number>;
  daily_eta: number[]; // length = daysInMonth (index 0 = day 1)
}

export interface MonthlyReportPayload {
  year: number;
  month: number;
  days_in_month: number;
  available_periods: { year: number; month: number; count: number }[];
  vessels: VesselCallWithKPI[];
  summary_totals: PeriodSummaryTotals;
  summary_averages: PeriodSummaryTotals;
  pelayaran: LineGroupBreakdown[];
  daily_totals: number[];
  weekly_totals: { week: number; label: string; count: number }[];
  sandar_totals: Record<string, number>;
  tolak_totals: Record<string, number>;
  statuses: {
    sandar: string[];
    tolak: string[];
  };
}

export function buildMonthlyReport(year: number, month: number): MonthlyReportPayload {
  const db = getDb();
  const { statuses, groups } = getMasterReferenceMaps(db);
  const vessels = listVesselCallsWithKPI(year, month);
  const days = getDaysInMonth(year, month);

  const sandarNames = statuses.filter((s) => s.category === "SANDAR").map((s) => s.name);
  const tolakNames = statuses.filter((s) => s.category === "TOLAK").map((s) => s.name);

  const { totals: summary_totals, averages: summary_averages } = aggregateVessels(vessels);

  const ksopByGroup = new Map<string, number>();
  for (const g of groups) {
    if (!ksopByGroup.has(g.flag_group)) {
      ksopByGroup.set(g.flag_group, g.ksop_target || 140);
    }
  }

  const daily_totals = new Array<number>(days).fill(0);
  const sandar_totals: Record<string, number> = {};
  const tolak_totals: Record<string, number> = {};
  for (const s of sandarNames) sandar_totals[s] = 0;
  for (const t of tolakNames) tolak_totals[t] = 0;

  const pelayaran: LineGroupBreakdown[] = MAJOR_LINE_GROUPS.map((groupName) => {
    const groupVessels = vessels.filter((v) => v.kpi.flag_group === groupName);
    const { totals, averages } = aggregateVessels(groupVessels);

    const sandar_counts: Record<string, number> = {};
    const tolak_counts: Record<string, number> = {};
    for (const s of sandarNames) sandar_counts[s] = 0;
    for (const t of tolakNames) tolak_counts[t] = 0;

    const daily_eta = new Array<number>(days).fill(0);

    for (const v of groupVessels) {
      const sKey = (v.status_sandar || "").trim().toUpperCase();
      if (sKey) {
        sandar_counts[sKey] = (sandar_counts[sKey] || 0) + 1;
        sandar_totals[sKey] = (sandar_totals[sKey] || 0) + 1;
      }
      const tKey = (v.status_tolak || "").trim().toUpperCase();
      if (tKey) {
        tolak_counts[tKey] = (tolak_counts[tKey] || 0) + 1;
        tolak_totals[tKey] = (tolak_totals[tKey] || 0) + 1;
      }

      // Daily ETA distribution (matches Excel's COUNTIF on ETA / ATB date in the selected month)
      const dateRef = v.eta_date || v.atb_date;
      if (dateRef) {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateRef);
        if (m) {
          const dy = Number(m[1]);
          const dm = Number(m[2]);
          const dd = Number(m[3]);
          if (dy === year && dm === month && dd >= 1 && dd <= days) {
            daily_eta[dd - 1] += 1;
            daily_totals[dd - 1] += 1;
          }
        }
      }
    }

    return {
      group: groupName,
      ksop_target: ksopByGroup.get(groupName) || 140,
      vessels: groupVessels,
      totals,
      averages,
      sandar_counts,
      tolak_counts,
      daily_eta,
    };
  });

  const weekly_totals: { week: number; label: string; count: number }[] = [];
  for (let w = 0; w < 5; w++) {
    const start = w * 7;
    if (start >= days) break;
    const end = Math.min(days, start + 7);
    let count = 0;
    for (let i = start; i < end; i++) count += daily_totals[i];
    weekly_totals.push({
      week: w + 1,
      label: `Minggu ${w + 1} (${start + 1}–${end})`,
      count,
    });
  }

  return {
    year,
    month,
    days_in_month: days,
    available_periods: listAvailablePeriods(),
    vessels,
    summary_totals,
    summary_averages,
    pelayaran,
    daily_totals,
    weekly_totals,
    sandar_totals,
    tolak_totals,
    statuses: {
      sandar: sandarNames,
      tolak: tolakNames,
    },
  };
}
