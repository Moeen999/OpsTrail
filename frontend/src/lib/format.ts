const pad = (n: number) => String(n).padStart(2, '0');

const keyOf = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Today as a calendar key (YYYY-MM-DD) in local time. */
export const todayKey = () => keyOf(new Date());

/** Calendar day of an ISO timestamp, in local time. */
export const dateKeyOf = (iso: string) => keyOf(new Date(iso));

/** Whole days from one calendar key to another. */
export const daysBetween = (fromKey: string, toKey: string) =>
  Math.round((new Date(`${toKey}T00:00:00`).getTime() - new Date(`${fromKey}T00:00:00`).getTime()) / 86_400_000);

export function formatMinutes(minutes: number) {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

/** "00:07:42" style elapsed time. */
export function formatClock(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  return [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60].map(pad).join(':');
}

export function formatDateKey(key: string, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
  return new Date(`${key}T00:00:00`).toLocaleDateString(undefined, options);
}

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

export const formatStamp = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "5 Dec – 18 Dec", or a single value when both days are missing. */
export function rangeLabel(from: string | null | undefined, to: string | null | undefined, year = false) {
  const options: Intl.DateTimeFormatOptions = year ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' };
  const a = from ? formatDateKey(from, options) : null;
  const b = to ? formatDateKey(to, options) : null;
  if (a && b) return a === b ? a : `${a} – ${b}`;
  return a ?? b ?? 'not scheduled';
}
