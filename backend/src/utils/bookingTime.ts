import { HttpError } from './httpError';

export const DEFAULT_SHOP_TIMEZONE = 'Asia/Kolkata' as const;
export const DEFAULT_GRACE_MINUTES = 60;
export const DEFAULT_TURNAROUND_BUFFER_MINUTES = 0;

/**
 * Legacy ambiguous abbreviations that MUST NOT be silently mapped to a city
 * (DST-unsafe / ambiguous). Only 'IST' is normalized to 'Asia/Kolkata'.
 */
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

/**
 * Returns true strictly for valid IANA timezone names (e.g. 'Asia/Kolkata', 'UTC', 'America/New_York').
 * Rejects ambiguous abbreviations such as 'PST', 'EST', 'GMT', 'GST', 'SGT', 'IST'.
 */
export function isValidIanaTimezone(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed === 'IST' || AMBIGUOUS_TIMEZONE_ABBREVIATIONS.has(trimmed.toUpperCase())) {
    return false;
  }
  try {
    Intl.DateTimeFormat('en-US', { timeZone: trimmed });
    // Ensure it looks like an IANA Region/City zone or explicit 'UTC'
    return trimmed === 'UTC' || trimmed.includes('/');
  } catch {
    return false;
  }
}

/**
 * Validates a timezone supplied via API for profile updates or new bookings.
 * Normalizes 'IST' -> 'Asia/Kolkata'. Rejects ambiguous abbreviations like 'PST', 'EST', etc.
 */
export function validateIanaTimezoneInput(value: unknown, fieldName = 'timezone'): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new HttpError(400, `${fieldName} is required and must be a valid IANA timezone (e.g. Asia/Kolkata).`);
  }
  const trimmed = value.trim();
  if (trimmed === 'IST') {
    return DEFAULT_SHOP_TIMEZONE;
  }
  if (AMBIGUOUS_TIMEZONE_ABBREVIATIONS.has(trimmed.toUpperCase())) {
    throw new HttpError(
      400,
      `Ambiguous timezone abbreviation "${trimmed}" is not supported. Please select a full IANA timezone (e.g. Asia/Kolkata, America/Los_Angeles).`,
    );
  }
  if (!isValidIanaTimezone(trimmed)) {
    throw new HttpError(
      400,
      `Invalid ${fieldName} "${trimmed}". Please select a valid IANA timezone (e.g. Asia/Kolkata).`,
    );
  }
  return trimmed;
}

/**
 * Resolves a stored profile/booking timezone safely for READ/DISPLAY/BACKFILL operations.
 * Normalizes 'IST' -> 'Asia/Kolkata'. Does NOT silently map EST/PST/GST/GMT/SGT to a city:
 * falls back explicitly to Asia/Kolkata and flags requiresConfirmation=true.
 */
export function resolveShopTimezone(raw: string | null | undefined): ResolvedTimezone {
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

/**
 * Returns short human-readable timezone label (e.g. 'IST' for Asia/Kolkata, or Intl short name).
 */
export function getTimezoneLabel(timeZone: string, date: Date = new Date()): string {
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

interface DateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  second: number; // 0-59
}

export function getZonedParts(date: Date, timeZone: string): DateParts {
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

/**
 * Converts a UTC instant to its timezone offset in milliseconds (local - UTC).
 */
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
  // Strip sub-second from utcMs for clean minute-level offset
  const roundedUtc = utcMs - (utcMs % 1000);
  return asUtc - roundedUtc;
}

/**
 * Parses a shop-local date ('YYYY-MM-DD') and time ('HH:mm') in an explicit IANA timezone
 * into a UTC ISO string. Strictly rejects:
 *  - invalid calendar dates (e.g. Feb 30)
 *  - invalid times (e.g. 25:00)
 *  - nonexistent DST spring-forward local times
 *  - ambiguous DST fall-back local times
 */
export function parseShopLocalToUtcIso(
  dateStr: string,
  timeStr: string,
  timeZoneInput: string,
): string {
  const timeZone = validateIanaTimezoneInput(timeZoneInput, 'timezone');
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateStr || '').trim());
  const tm = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec((timeStr || '').trim());
  if (!dm || !tm) {
    throw new HttpError(400, 'Invalid date or time format. Expected YYYY-MM-DD and HH:mm.');
  }

  const year = Number(dm[1]);
  const month = Number(dm[2]);
  const day = Number(dm[3]);
  const hour = Number(tm[1]);
  const minute = Number(tm[2]);
  const second = tm[3] ? Number(tm[3]) : 0;

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    throw new HttpError(400, 'Invalid date or time value.');
  }

  // Validate real calendar date (e.g. reject 2026-02-30)
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    throw new HttpError(400, `Invalid calendar date: ${dateStr}.`);
  }

  const naiveUtcMs = Date.UTC(year, month - 1, day, hour, minute, second, 0);

  // Sample offsets around the target to detect DST transitions reliably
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

  const validUtcCandidates = candidateOffsets
    .map((offset) => naiveUtcMs - offset)
    .filter(matchesLocal);
  const uniqueMatches = Array.from(new Set(validUtcCandidates));

  if (uniqueMatches.length === 0) {
    throw new HttpError(
      400,
      `Local time ${dateStr} ${timeStr} does not exist in timezone ${timeZone} (DST transition gap). Choose another time.`,
    );
  }
  if (uniqueMatches.length > 1) {
    throw new HttpError(
      400,
      `Local time ${dateStr} ${timeStr} is ambiguous in timezone ${timeZone} (DST fallback overlap). Provide an explicit UTC/offset timestamp.`,
    );
  }

  return new Date(uniqueMatches[0]).toISOString();
}

/**
 * Formats an ISO timestamp in the given shop timezone with timezone label.
 * Example: "5 Jan 2027, 10:30 AM IST"
 */
export function formatShopDateTime(
  dateInput: Date | string | null | undefined,
  timeZoneInput: string | null | undefined = DEFAULT_SHOP_TIMEZONE,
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
 * Formats a booking range in the given shop timezone.
 * Example: "5 Jan 2027, 10:30 AM → 6 Jan 2027, 6:00 PM IST"
 */
export function formatShopRange(
  pickupInput: Date | string,
  returnInput: Date | string,
  timeZoneInput: string | null | undefined = DEFAULT_SHOP_TIMEZONE,
): string {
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

/**
 * Returns the YYYY-MM-DD calendar date key for a timestamp inside the given shop timezone.
 */
export function getShopDateKey(
  dateInput: Date | string = new Date(),
  timeZoneInput: string | null | undefined = DEFAULT_SHOP_TIMEZONE,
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

/**
 * Returns UTC start/end bounds [00:00:00.000, 23:59:59.999] for a calendar date in shop timezone.
 */
export function getShopDayBoundsUtc(
  dateOrKey: Date | string = new Date(),
  timeZoneInput: string | null | undefined = DEFAULT_SHOP_TIMEZONE,
): { dateKey: string; startUtc: Date; endUtc: Date } {
  const tz = resolveShopTimezone(timeZoneInput).timezone;
  const dateKey = getShopDateKey(dateOrKey, tz);
  const [y, m, d] = dateKey.split('-').map(Number);

  const startNaive = Date.UTC(y, m - 1, d, 0, 0, 0, 0);
  const startOffset = getTzOffsetMs(startNaive, tz);
  const startUtc = new Date(startNaive - startOffset);

  const nextDayNaive = Date.UTC(y, m - 1, d + 1, 0, 0, 0, 0);
  const nextOffset = getTzOffsetMs(nextDayNaive, tz);
  const endUtc = new Date(nextDayNaive - nextOffset - 1);

  return { dateKey, startUtc, endUtc };
}

/**
 * Formats an exact ISO string strictly requiring an explicit timezone designator (Z or ±HH:MM).
 */
export function parseStrictTimestampWithOffset(value: unknown, fieldName: string): Date {
  if (typeof value !== 'string' || !value.trim()) {
    throw new HttpError(400, `${fieldName} is required.`);
  }
  const trimmed = value.trim();
  if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
    throw new HttpError(
      400,
      `${fieldName} must include an explicit timezone offset (e.g. Z or +05:30).`,
    );
  }
  const parsed = new Date(trimmed);
  if (isNaN(parsed.getTime())) {
    throw new HttpError(400, `Invalid ${fieldName} timestamp.`);
  }
  return parsed;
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
 *
 * Examples (graceMinutes = 60):
 *   - 8h (480m)      -> 1 day  ("8 hours · billed as 1 day")
 *   - 25h (1500m)    -> 1 day  ("25 hours · billed as 1 day with grace")
 *   - 25h 1m (1501m) -> 2 days ("25 hours 1 min · billed as 2 days")
 *   - 26h (1560m)    -> 2 days ("26 hours · billed as 2 days")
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
  // Use ceil on seconds? Exact minute boundary via floor/round:
  // If diffMs is exact multiple of 60_000, exact integer. If sub-minute overflow (e.g. +10s past 25h00m), ceil to avoid waiving extra time!
  const durationMinutes =
    diffMs === 0 ? 0 : Math.ceil(diffMs / 60_000);
  const durationHours = durationMinutes / 60;

  const billableMinutes = Math.max(0, durationMinutes - graceMinutes);
  const billableDays = Math.max(1, Math.ceil(billableMinutes / 1440));

  // Grace visibly saved a full extra day when without grace it would have been billableDays + 1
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
