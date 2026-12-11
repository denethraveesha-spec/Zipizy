/** Date arithmetic on calendar dates (no time of day, no time zone surprises). */

export interface YMD {
  y: number;
  m: number; // 1-12
  d: number;
}

export function parseYMD(value: string): YMD {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) throw new Error("Enter a date.");
  const ymd = { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
  if (ymd.m < 1 || ymd.m > 12 || ymd.d < 1 || ymd.d > daysInMonth(ymd.y, ymd.m)) throw new Error("That date does not exist.");
  return ymd;
}

export function formatYMD({ y, m, d }: YMD): string {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function toDays({ y, m, d }: YMD): number {
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

function fromDays(days: number): YMD {
  const date = new Date(days * 86400000);
  return { y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() };
}

export function weekday(date: YMD): number {
  return new Date(Date.UTC(date.y, date.m - 1, date.d)).getUTCDay();
}

export interface Difference {
  years: number;
  months: number;
  days: number;
  totalDays: number;
  weeks: number;
  weekdays: number;
  /** True when the end is before the start; the parts are then shown as positive. */
  negative: boolean;
}

/** Calendar difference: whole years, then months, then days, like an age. */
export function difference(start: YMD, end: YMD, includeEnd = false): Difference {
  let a = start;
  let b = end;
  const negative = toDays(b) < toDays(a);
  if (negative) [a, b] = [b, a];
  if (includeEnd) b = fromDays(toDays(b) + 1);
  // Largest whole number of months that fits, then the days left over.
  let totalMonths = (b.y - a.y) * 12 + (b.m - a.m);
  while (totalMonths > 0 && toDays(addToDate(a, 0, totalMonths, 0)) > toDays(b)) totalMonths--;
  const anchor = addToDate(a, 0, totalMonths, 0);
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  const days = toDays(b) - toDays(anchor);
  const totalDays = toDays(b) - toDays(a);
  let weekdays = 0;
  const full = Math.floor(totalDays / 7);
  weekdays = full * 5;
  for (let i = full * 7; i < totalDays; i++) {
    const wd = (weekday(a) + i) % 7;
    if (wd !== 0 && wd !== 6) weekdays++;
  }
  return { years, months, days, totalDays, weeks: Math.floor(totalDays / 7), weekdays, negative };
}

/** Add years, months and days. Month ends are clamped (31 Jan + 1 month = 28/29 Feb). */
export function addToDate(date: YMD, years: number, months: number, days: number): YMD {
  const totalMonths = date.y * 12 + (date.m - 1) + years * 12 + months;
  const y = Math.floor(totalMonths / 12);
  const m = (totalMonths % 12) + 1;
  const d = Math.min(date.d, daysInMonth(y, m));
  return fromDays(toDays({ y, m, d }) + days);
}

/** Add working days (Monday to Friday). */
export function addWeekdays(date: YMD, count: number): YMD {
  let days = toDays(date);
  const step = count < 0 ? -1 : 1;
  let left = Math.abs(count);
  while (left > 0) {
    days += step;
    const wd = weekday(fromDays(days));
    if (wd !== 0 && wd !== 6) left--;
  }
  return fromDays(days);
}
