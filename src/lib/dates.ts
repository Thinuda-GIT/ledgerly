/**
 * Date helpers. Dates are local calendar days written as "YYYY-MM-DD", so there are no
 * time zone surprises: a transaction on the 31st stays on the 31st everywhere.
 */

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** A Date's local calendar day as YYYY-MM-DD. */
export function toISODate(d: Date): string {
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Today's local date. */
export function today(now: Date = new Date()): string {
  return toISODate(now);
}

/** True for a real calendar date in YYYY-MM-DD form. */
export function isISODate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(y, mo);
}

/** Split YYYY-MM-DD into numbers. */
export function parts(date: string): [number, number, number] {
  const [y, m, d] = date.split("-").map(Number);
  return [y ?? 0, m ?? 1, d ?? 1];
}

/** Days in a month (month is 1-12). */
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** Build a date, clamping the day to the month's length: (2026, 2, 31) → 2026-02-28. */
export function makeDate(year: number, month: number, day: number): string {
  const y = year + Math.floor((month - 1) / 12);
  const m = ((((month - 1) % 12) + 12) % 12) + 1;
  return `${pad(y, 4)}-${pad(m)}-${pad(Math.min(day, daysInMonth(y, m)))}`;
}

/** Add days. */
export function addDays(date: string, n: number): string {
  const [y, m, d] = parts(date);
  return toISODate(new Date(y, m - 1, d + n));
}

/**
 * Add months, keeping `anchorDay` (default: the date's own day) where the month allows:
 * 2026-01-31 + 1 month → 2026-02-28, and with anchorDay 31 the month after → 2026-03-31.
 */
export function addMonths(date: string, n: number, anchorDay?: number): string {
  const [y, m, d] = parts(date);
  return makeDate(y, m + n, anchorDay ?? d);
}

/** "YYYY-MM" for a date. */
export function monthOf(date: string): string {
  return date.slice(0, 7);
}

/** Move a "YYYY-MM" month key by n months. */
export function shiftMonth(month: string, n: number): string {
  return monthOf(makeDate(Number(month.slice(0, 4)), Number(month.slice(5, 7)) + n, 1));
}

/** First and last day of a "YYYY-MM" month. */
export function monthRange(month: string): { start: string; end: string; days: number } {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  const days = daysInMonth(y, m);
  return { start: `${month}-01`, end: `${month}-${pad(days)}`, days };
}
