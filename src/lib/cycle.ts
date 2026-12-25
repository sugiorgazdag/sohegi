import {
  addDays,
  differenceInCalendarDays,
  format,
  getDaysInMonth,
  parseISO,
  subDays,
} from "date-fns";
import type { PaydayCycle } from "@/types/sohegi";

const MONTHS_ID = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];
const MONTHS_EN = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function clampedDay(year: number, monthIndex: number, targetDay: number): Date {
  const maxDay = getDaysInMonth(new Date(year, monthIndex, 1));
  return new Date(year, monthIndex, Math.min(Math.max(1, targetDay), maxDay));
}

export function toCycleKeyFromDate(isoDate: string, cycleStartDay: number): string {
  const d = parseISO(isoDate);
  if (cycleStartDay <= 1) {
    return format(d, "yyyy-MM");
  }
  // If date is >= cycleStartDay, it belongs to the cycle ending next month
  if (d.getDate() >= cycleStartDay) {
    const nextMonth = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    return format(nextMonth, "yyyy-MM");
  }
  return format(d, "yyyy-MM");
}

export function getCycleFromKey(cycleKey: string, cycleStartDay: number): PaydayCycle {
  const [yearStr, monthStr] = cycleKey.split("-");
  const year = parseInt(yearStr, 10);
  const endMonthIndex = parseInt(monthStr, 10) - 1;

  let start: Date;
  let end: Date;

  if (cycleStartDay <= 1) {
    start = new Date(year, endMonthIndex, 1);
    end = new Date(year, endMonthIndex, getDaysInMonth(start));
  } else {
    start = clampedDay(year, endMonthIndex - 1, cycleStartDay);
    const nextCycleStart = clampedDay(year, endMonthIndex, cycleStartDay);
    end = subDays(nextCycleStart, 1);
  }

  const startDate = format(start, "yyyy-MM-dd");
  const endDate = format(end, "yyyy-MM-dd");
  const totalDays = differenceInCalendarDays(end, start) + 1;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let daysElapsed = 0;
  let daysRemaining = totalDays;

  if (today > end) {
    daysElapsed = totalDays;
    daysRemaining = 0;
  } else if (today >= start) {
    daysElapsed = differenceInCalendarDays(today, start) + 1;
    daysRemaining = Math.max(0, differenceInCalendarDays(end, today));
  }

  const startMonthId = MONTHS_ID[start.getMonth()];
  const endMonthId = MONTHS_ID[end.getMonth()];
  const startMonthEn = MONTHS_EN[start.getMonth()];
  const endMonthEn = MONTHS_EN[end.getMonth()];

  const labelId =
    start.getFullYear() === end.getFullYear()
      ? `${start.getDate()} ${startMonthId} – ${end.getDate()} ${endMonthId} ${end.getFullYear()}`
      : `${start.getDate()} ${startMonthId} ${start.getFullYear()} – ${end.getDate()} ${endMonthId} ${end.getFullYear()}`;

  const labelEn =
    start.getFullYear() === end.getFullYear()
      ? `${startMonthEn} ${start.getDate()} – ${endMonthEn} ${end.getDate()}, ${end.getFullYear()}`
      : `${startMonthEn} ${start.getDate()}, ${start.getFullYear()} – ${endMonthEn} ${end.getDate()}, ${end.getFullYear()}`;

  return {
    key: cycleKey,
    startDate,
    endDate,
    labelId,
    labelEn,
    shortLabelId: `${endMonthId} ${end.getFullYear()}`,
    shortLabelEn: `${endMonthEn} ${end.getFullYear()}`,
    totalDays,
    daysElapsed,
    daysRemaining,
  };
}

export function getActiveCycleKey(cycleStartDay: number): string {
  const today = format(new Date(), "yyyy-MM-dd");
  return toCycleKeyFromDate(today, cycleStartDay);
}

export function shiftCycleKey(cycleKey: string, deltaMonths: number): string {
  const [yearStr, monthStr] = cycleKey.split("-");
  const date = new Date(parseInt(yearStr, 10), parseInt(monthStr, 10) - 1 + deltaMonths, 1);
  return format(date, "yyyy-MM");
}

export function getRecentCycleKeys(endCycleKey: string, count: number): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    keys.push(shiftCycleKey(endCycleKey, -i));
  }
  return keys;
}

export function isDateInRange(isoDate: string, startDate: string, endDate: string): boolean {
  return isoDate >= startDate && isoDate <= endDate;
}

export function dateForDayInCycle(cycle: PaydayCycle, dayOfMonth: number): string {
  const start = parseISO(cycle.startDate);
  const end = parseISO(cycle.endDate);
  let cursor = start;
  while (cursor <= end) {
    if (cursor.getDate() === dayOfMonth) {
      return format(cursor, "yyyy-MM-dd");
    }
    cursor = addDays(cursor, 1);
  }
  // Fallback if month is shorter than dayOfMonth
  return cycle.startDate;
}
