export const DAY_MS = 86_400_000;

const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad = (n) => String(n).padStart(2, '0');

/**
 * Calendar days are stored and compared as 'YYYY-MM-DD' keys, so nothing
 * depends on the server's own timezone. Arithmetic on keys is done in UTC;
 * "today" for a person is computed in that person's time zone.
 */

export function isValidDateKey(key) {
  const match = DATE_KEY.exec(String(key ?? ''));
  if (!match) return false;
  const date = keyToDate(key);
  return (
    date.getUTCFullYear() === Number(match[1]) &&
    date.getUTCMonth() === Number(match[2]) - 1 &&
    date.getUTCDate() === Number(match[3])
  );
}

export function keyToDate(key) {
  const match = DATE_KEY.exec(String(key));
  if (!match) throw new TypeError(`Invalid date key: ${key}`);
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

export const dateToKey = (date) =>
  `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

export function addDays(key, days) {
  const date = keyToDate(key);
  date.setUTCDate(date.getUTCDate() + days);
  return dateToKey(date);
}

/** Whole days from key `a` back to key `b` (negative when `b` is later). */
export const diffDays = (a, b) => Math.round((keyToDate(a) - keyToDate(b)) / DAY_MS);

/** 0 = Sunday … 6 = Saturday */
export const weekday = (key) => keyToDate(key).getUTCDay();

const formatters = new Map();

/** Calendar values of `date` in an IANA time zone. */
export function zonedParts(date, timeZone) {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  const parts = {};
  for (const part of formatter.formatToParts(date)) parts[part.type] = part.value;
  return {
    dateKey: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    weekday: WEEKDAYS.indexOf(parts.weekday),
  };
}

/** Today's key for someone in `timeZone`. */
export const todayKey = (timeZone) => zonedParts(new Date(), timeZone).dateKey;

/** Returns the zone unchanged if this runtime knows it, otherwise null. */
export function resolveTimeZone(timeZone) {
  if (typeof timeZone !== 'string' || !timeZone.trim()) return null;
  const zone = timeZone.trim();
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return zone;
  } catch {
    return null;
  }
}
