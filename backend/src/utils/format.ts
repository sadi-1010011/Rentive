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

/**
 * Format a number as currency using Indian grouping (e.g. "₹1,950").
 * Drops ".00" for whole amounts and preserves up to 2 decimal places otherwise.
 */
export function formatCurrency(amount: number, symbol = '₹'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round(safe * 100) / 100;
  const isNegative = rounded < 0;
  const formatted = Math.abs(rounded).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return `${isNegative ? '-' : ''}${symbol}${formatted}`;
}

/**
 * Format a Date or ISO string to an unambiguous human-readable date.
 * e.g. "5 Jan 2027"
 */
export function formatDate(date: Date | string): string {
  if (date instanceof Date) {
    if (isNaN(date.getTime())) return String(date);
    return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  }
  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const d = isoDateOnly
    ? new Date(Number(isoDateOnly[1]), Number(isoDateOnly[2]) - 1, Number(isoDateOnly[3]))
    : new Date(date);
  if (isNaN(d.getTime())) return String(date);
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
