import { keyToDate } from './dates.js';

export function formatMinutes(minutes) {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

// Date keys are formatted in UTC because a key *is* a calendar day.
export const longDate = (dateKey) =>
  new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(
    keyToDate(dateKey),
  );

export const shortDate = (dateKey) =>
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(keyToDate(dateKey));
