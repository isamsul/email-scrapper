import { z } from 'zod';

/**
 * Filtering by the day a list was uploaded. The user picks calendar days (`2026-12-25`) in their own time zone, which
 * the browser sends along (`tz=Asia/Dhaka`); the server turns them into the UTC instants the database stores.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

function isDay(day: string): boolean {
  const d = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(day);
}

function isTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const blank = (s: string | undefined) => s || undefined;
const day = z
  .string()
  .trim()
  .refine((s) => !s || (/^\d{4}-\d{2}-\d{2}$/.test(s) && isDay(s)), 'Use a date such as 2026-12-25.')
  .optional()
  .transform(blank);

/** The query parameters of the filter; both days are included, and either may be left out. */
export const uploadDateFields = {
  uploadedFrom: day,
  uploadedTo: day,
  tz: z
    .string()
    .trim()
    .max(64)
    .refine((s) => !s || isTimeZone(s), 'Unknown time zone.')
    .optional()
    .transform(blank),
};

export interface UploadDates {
  uploadedFrom?: string;
  uploadedTo?: string;
  tz?: string;
}

/** For `.refine()`: days written as YYYY-MM-DD compare as text. */
export const datesInOrder = (v: UploadDates): boolean =>
  !v.uploadedFrom || !v.uploadedTo || v.uploadedFrom <= v.uploadedTo;
export const DATES_IN_ORDER = {
  path: ['uploadedTo'],
  message: 'The end date must not be before the start date.',
};

/**
 * The first instant of a calendar day in a time zone. It searches for the moment the local date changes instead of
 * adding an offset, so it is also right on the days the clocks change (even where midnight itself is skipped).
 */
export function startOfDay(date: string, tz: string): Date {
  const local = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const dayAt = (t: number) => {
    const p = Object.fromEntries(local.formatToParts(t).map((x) => [x.type, x.value]));
    return `${p.year!.padStart(4, '0')}-${p.month}-${p.day}`;
  };
  const midnight = Date.parse(`${date}T00:00:00Z`);
  let before = midnight - 15 * HOUR; // the time zones reach from UTC+14 to UTC-12
  let after = midnight + 13 * HOUR;
  while (after - before > MINUTE) {
    const mid = before + Math.floor((after - before) / 2 / MINUTE) * MINUTE;
    if (dayAt(mid) >= date) after = mid;
    else before = mid;
  }
  return new Date(after);
}

const nextDay = (date: string) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + 24 * HOUR).toISOString().slice(0, 10);

/** The filter as a range of UTC instants (`lt` is the start of the day after `uploadedTo`); undefined when not set. */
export function uploadRange({ uploadedFrom, uploadedTo, tz = 'UTC' }: UploadDates) {
  if (!uploadedFrom && !uploadedTo) return undefined;
  return {
    ...(uploadedFrom ? { gte: startOfDay(uploadedFrom, tz) } : {}),
    ...(uploadedTo ? { lt: startOfDay(nextDay(uploadedTo), tz) } : {}),
  };
}

const plainDay = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });
const dayText = (d: string) => (isDay(d) ? plainDay.format(new Date(`${d}T00:00:00Z`)) : d);

/** "Dec 1, 2026 – Dec 25, 2026", "from Dec 1, 2026", "until Dec 25, 2026"; empty when not set. */
export function uploadDatesText({ uploadedFrom: from, uploadedTo: to }: UploadDates): string {
  if (from && to) return from === to ? dayText(from) : `${dayText(from)} – ${dayText(to)}`;
  if (from) return `from ${dayText(from)}`;
  return to ? `until ${dayText(to)}` : '';
}
