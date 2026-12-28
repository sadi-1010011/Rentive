export const DEFAULT_SHOP_TIMEZONE = 'Asia/Kolkata' as const;
export const DEFAULT_SHOP_OPEN_HOUR = 9;
export const DEFAULT_SHOP_CLOSE_HOUR = 20;
export const DEFAULT_ROLLOVER_PICKUP_HOUR = 10;
export const DEFAULT_GRACE_MINUTES = 60;
export const DEFAULT_TURNAROUND_BUFFER_MINUTES = 0;

export const AMBIGUOUS_TIMEZONE_ABBREVIATIONS = new Set([
  'EST',
  'PST',
  'MST',
  'CST',
  'GMT',
  'GST',
  'SGT',
  'BST',
  'PDT',
  'EDT',
  'CDT',
  'MDT',
]);

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const DISPLAY_TZ_LABELS: Record<string, string> = {
  'Asia/Kolkata': 'IST',
  'Asia/Calcutta': 'IST',
  'Asia/Dubai': 'GST',
  'Asia/Singapore': 'SGT',
};

export interface ResolvedTimezone {
  timezone: string;
  isFallback: boolean;
  isAmbiguous: boolean;
  requiresConfirmation: boolean;
  original: string | null;
}

export function isValidIanaTimezone(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed === 'IST' || AMBIGUOUS_TIMEZONE_ABBREVIATIONS.has(trimmed.toUpperCase())) {
    return false;
  }
  try {
    Intl.DateTimeFormat('en-US', { timeZone: trimmed });
    return trimmed === 'UTC' || trimmed.includes('/');
  } catch {
    return false;
  }
}

/**
 * Resolves a stored profile/booking timezone safely for display & calculations.
 * Normalizes 'IST' -> 'Asia/Kolkata'. Does NOT silently map EST/PST/GST/GMT/SGT
 * to a city; falls back explicitly to Asia/Kolkata and flags requiresConfirmation=true.
 */
export function resolveShopTimezone(raw?: string | null): ResolvedTimezone {
  const original = raw?.trim() || null;
  if (!original) {
    return {
      timezone: DEFAULT_SHOP_TIMEZONE,
      isFallback: true,
      isAmbiguous: false,
      requiresConfirmation: true,
      original: null,
    };
  }
  if (original === 'IST' || original === 'Asia/Calcutta') {
    return {
      timezone: DEFAULT_SHOP_TIMEZONE,
      isFallback: false,
      isAmbiguous: false,
      requiresConfirmation: false,
      original,
    };
  }
  if (AMBIGUOUS_TIMEZONE_ABBREVIATIONS.has(original.toUpperCase())) {
    return {
      timezone: DEFAULT_SHOP_TIMEZONE,
      isFallback: true,
      isAmbiguous: true,
      requiresConfirmation: true,
      original,
    };
  }
  if (isValidIanaTimezone(original)) {
    return {
      timezone: original,
      isFallback: false,
      isAmbiguous: false,
      requiresConfirmation: false,
      original,
    };
  }
  return {
    timezone: DEFAULT_SHOP_TIMEZONE,
    isFallback: true,
    isAmbiguous: true,
    requiresConfirmation: true,
    original,
  };
}

export function getTimezoneLabel(timeZone?: string | null, date: Date = new Date()): string {
  const resolved = resolveShopTimezone(timeZone).timezone;
  if (DISPLAY_TZ_LABELS[resolved]) return DISPLAY_TZ_LABELS[resolved];
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: resolved,
      timeZoneName: 'short',
    }).formatToParts(date);
    return parts.find((p) => p.type === 'timeZoneName')?.value || resolved;
  } catch {
    return resolved;
  }
}

export interface ZonedDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function getZonedParts(date: Date, timeZone: string): ZonedDateParts {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = dtf.formatToParts(date);
  const pick = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const rawHour = pick('hour');
  return {
    year: pick('year'),
    month: pick('month'),
    day: pick('day'),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: pick('minute'),
    second: pick('second'),
  };
}

function getTzOffsetMs(utcMs: number, timeZone: string): number {
  const parts = getZonedParts(new Date(utcMs), timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
    0,
  );
  const roundedUtc = utcMs - (utcMs % 1000);
  return asUtc - roundedUtc;
}

export function parseShopLocalToUtcIso(
  dateStr: string,
  timeStr: string,
  timeZoneInput?: string | null,
): string {
  const timeZone = resolveShopTimezone(timeZoneInput).timezone;
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateStr || '').trim());
  const tm = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec((timeStr || '').trim());
  if (!dm || !tm) {
    throw new Error('Invalid date or time format. Expected YYYY-MM-DD and HH:mm.');
  }

  const year = Number(dm[1]);
  const month = Number(dm[2]);
  const day = Number(dm[3]);
  const hour = Number(tm[1]);
  const minute = Number(tm[2]);
  const second = tm[3] ? Number(tm[3]) : 0;

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    throw new Error('Invalid date or time value.');
  }

  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar date: ${dateStr}.`);
  }

  const naiveUtcMs = Date.UTC(year, month - 1, day, hour, minute, second, 0);
  const offsetBefore = getTzOffsetMs(naiveUtcMs - 12 * 3600_000, timeZone);
  const offsetAfter = getTzOffsetMs(naiveUtcMs + 12 * 3600_000, timeZone);
  const candidateOffsets = Array.from(new Set([offsetBefore, offsetAfter]));

  const matchesLocal = (candidateUtcMs: number) => {
    const p = getZonedParts(new Date(candidateUtcMs), timeZone);
    return (
      p.year === year &&
      p.month === month &&
      p.day === day &&
      p.hour === hour &&
      p.minute === minute &&
      p.second === second
    );
  };

  const uniqueMatches = Array.from(
    new Set(candidateOffsets.map((offset) => naiveUtcMs - offset).filter(matchesLocal)),
  );

  if (uniqueMatches.length === 0) {
    throw new Error(
      `Local time ${dateStr} ${timeStr} does not exist in timezone ${timeZone} (DST gap).`,
    );
  }
  if (uniqueMatches.length > 1) {
    throw new Error(
      `Local time ${dateStr} ${timeStr} is ambiguous in timezone ${timeZone} (DST fallback).`,
    );
  }

  return new Date(uniqueMatches[0]).toISOString();
}

export function safeParseShopLocalToUtcIso(
  dateStr: string,
  timeStr: string,
  timeZoneInput?: string | null,
): { iso: string | null; error: string | null } {
  try {
    return { iso: parseShopLocalToUtcIso(dateStr, timeStr, timeZoneInput), error: null };
  } catch (err) {
    return { iso: null, error: err instanceof Error ? err.message : 'Invalid date/time.' };
  }
}

export function getShopDateKey(
  dateInput: Date | string = new Date(),
  timeZoneInput?: string | null,
): string {
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    return dateInput.trim();
  }
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const tz = resolveShopTimezone(timeZoneInput).timezone;
  const p = getZonedParts(d, tz);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

export function getShopTimeInput(
  dateInput: Date | string = new Date(),
  timeZoneInput?: string | null,
): string {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return '10:00';
  const tz = resolveShopTimezone(timeZoneInput).timezone;
  const p = getZonedParts(d, tz);
  return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
}

export function formatShopTime(
  dateInput: Date | string | null | undefined,
  timeZoneInput?: string | null,
): string {
  if (!dateInput) return '';
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const tz = resolveShopTimezone(timeZoneInput).timezone;
  const p = getZonedParts(d, tz);
  const meridiem = p.hour >= 12 ? 'PM' : 'AM';
  const hour12 = p.hour % 12 || 12;
  return `${hour12}:${String(p.minute).padStart(2, '0')} ${meridiem}`;
}

export function formatShopDateTime(
  dateInput: Date | string | null | undefined,
  timeZoneInput?: string | null,
): string {
  if (!dateInput) return '';
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return String(dateInput);
  const tz = resolveShopTimezone(timeZoneInput).timezone;
  const p = getZonedParts(d, tz);
  const meridiem = p.hour >= 12 ? 'PM' : 'AM';
  const hour12 = p.hour % 12 || 12;
  const minStr = String(p.minute).padStart(2, '0');
  const label = getTimezoneLabel(tz, d);
  return `${p.day} ${SHORT_MONTHS[p.month - 1]} ${p.year}, ${hour12}:${minStr} ${meridiem} ${label}`;
}

/**
 * Formats a booking period in shop timezone.
 * Example: "5 Jan 2027, 10:30 AM → 6 Jan 2027, 6:00 PM IST"
 */
export function formatShopRange(
  pickupInput: Date | string | null | undefined,
  returnInput: Date | string | null | undefined,
  timeZoneInput?: string | null,
): string {
  if (!pickupInput || !returnInput) return '';
  const pDate = pickupInput instanceof Date ? pickupInput : new Date(pickupInput);
  const rDate = returnInput instanceof Date ? returnInput : new Date(returnInput);
  if (isNaN(pDate.getTime()) || isNaN(rDate.getTime())) {
    return `${String(pickupInput)} → ${String(returnInput)}`;
  }
  const tz = resolveShopTimezone(timeZoneInput).timezone;
  const fmtNoLabel = (d: Date) => {
    const p = getZonedParts(d, tz);
    const meridiem = p.hour >= 12 ? 'PM' : 'AM';
    const hour12 = p.hour % 12 || 12;
    const minStr = String(p.minute).padStart(2, '0');
    return `${p.day} ${SHORT_MONTHS[p.month - 1]} ${p.year}, ${hour12}:${minStr} ${meridiem}`;
  };
  const label = getTimezoneLabel(tz, rDate);
  return `${fmtNoLabel(pDate)} → ${fmtNoLabel(rDate)} ${label}`;
}

export function getShopDayBoundsUtc(
  dateOrKey: Date | string = new Date(),
  timeZoneInput?: string | null,
): { dateKey: string; startUtc: Date; endUtc: Date } {
  const tz = resolveShopTimezone(timeZoneInput).timezone;
  const dateKey = getShopDateKey(dateOrKey, tz);
  const [y, m, d] = dateKey.split('-').map(Number);

  const startNaive = Date.UTC(y, m - 1, d, 0, 0, 0, 0);
  const startUtc = new Date(startNaive - getTzOffsetMs(startNaive, tz));

  const nextDayNaive = Date.UTC(y, m - 1, d + 1, 0, 0, 0, 0);
  const endUtc = new Date(nextDayNaive - getTzOffsetMs(nextDayNaive, tz) - 1);

  return { dateKey, startUtc, endUtc };
}

function addDaysToDateKey(dateKey: string, dayOffset: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + dayOffset));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(next.getUTCDate()).padStart(2, '0')}`;
}

/**
 * Default wizard pickup/return times in shop timezone:
 *  - Pickup: next full hour inside 09:00–20:00 shop TZ; if after 20:00 rolls to 10:00 AM next day.
 *  - Return: pickup + 24 hours.
 */
export function getDefaultPickupReturn(
  now: Date = new Date(),
  timeZoneInput?: string | null,
): {
  pickupDate: string;
  pickupTime: string;
  returnDate: string;
  returnTime: string;
  pickupIso: string;
  returnIso: string;
} {
  const tz = resolveShopTimezone(timeZoneInput).timezone;
  const p = getZonedParts(now, tz);
  const todayKey = `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;

  let nextHour = p.minute > 0 || p.second > 0 ? p.hour + 1 : p.hour;
  let pickupDate = todayKey;

  if (nextHour < DEFAULT_SHOP_OPEN_HOUR) {
    nextHour = DEFAULT_SHOP_OPEN_HOUR;
  } else if (nextHour > DEFAULT_SHOP_CLOSE_HOUR) {
    pickupDate = addDaysToDateKey(todayKey, 1);
    nextHour = DEFAULT_ROLLOVER_PICKUP_HOUR;
  }

  const pickupTime = `${String(nextHour).padStart(2, '0')}:00`;
  const pickupIso = parseShopLocalToUtcIso(pickupDate, pickupTime, tz);
  const returnDateObj = new Date(new Date(pickupIso).getTime() + 24 * 60 * 60 * 1000);
  const returnIso = returnDateObj.toISOString();

  return {
    pickupDate,
    pickupTime,
    returnDate: getShopDateKey(returnDateObj, tz),
    returnTime: getShopTimeInput(returnDateObj, tz),
    pickupIso,
    returnIso,
  };
}

export type DurationPreset = '4h' | '12h' | '1d' | '2d' | 'custom';

export function applyDurationPreset(
  pickupIso: string,
  preset: Exclude<DurationPreset, 'custom'>,
  timeZoneInput?: string | null,
): { returnDate: string; returnTime: string; returnIso: string } {
  const hours = preset === '4h' ? 4 : preset === '12h' ? 12 : preset === '1d' ? 24 : 48;
  const base = new Date(pickupIso);
  const next = new Date(base.getTime() + hours * 60 * 60 * 1000);
  const tz = resolveShopTimezone(timeZoneInput).timezone;
  return {
    returnDate: getShopDateKey(next, tz),
    returnTime: getShopTimeInput(next, tz),
    returnIso: next.toISOString(),
  };
}

export interface BillableDurationResult {
  durationMinutes: number;
  durationHours: number;
  billableDays: number;
  graceApplied: boolean;
  label: string;
}

/**
 * Integer-minute billable days calculation (immune to floating-point drift):
 *   billableDays = max(1, ceil((durationMinutes - graceMinutes) / 1440))
 */
export function calculateBillableDuration(
  pickupAt: Date | string,
  returnAt: Date | string,
  graceMinutes: number = DEFAULT_GRACE_MINUTES,
): BillableDurationResult {
  const start = pickupAt instanceof Date ? pickupAt : new Date(pickupAt);
  const end = returnAt instanceof Date ? returnAt : new Date(returnAt);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return {
      durationMinutes: 0,
      durationHours: 0,
      billableDays: 1,
      graceApplied: false,
      label: '1 day',
    };
  }

  const diffMs = Math.max(0, end.getTime() - start.getTime());
  const durationMinutes = diffMs === 0 ? 0 : Math.ceil(diffMs / 60_000);
  const durationHours = durationMinutes / 60;

  const billableMinutes = Math.max(0, durationMinutes - graceMinutes);
  const billableDays = Math.max(1, Math.ceil(billableMinutes / 1440));
  const rawDaysWithoutGrace = Math.max(1, Math.ceil(durationMinutes / 1440));
  const graceApplied = durationMinutes > 0 && rawDaysWithoutGrace > billableDays;

  const hrsPart = Math.floor(durationMinutes / 60);
  const minsPart = durationMinutes % 60;
  const durationText =
    hrsPart > 0 && minsPart > 0
      ? `${hrsPart} hour${hrsPart === 1 ? '' : 's'} ${minsPart} min`
      : hrsPart > 0
        ? `${hrsPart} hour${hrsPart === 1 ? '' : 's'}`
        : `${minsPart} min`;

  const dayText = `${billableDays} day${billableDays === 1 ? '' : 's'}`;
  const label = graceApplied
    ? `${durationText} · billed as ${dayText} with grace`
    : `${durationText} · billed as ${dayText}`;

  return {
    durationMinutes,
    durationHours,
    billableDays,
    graceApplied,
    label,
  };
}
