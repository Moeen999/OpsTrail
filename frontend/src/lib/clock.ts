/**
 * The browser's clock is nudged to match the server's, so the live session
 * timer stays accurate even if this device's clock is a little off.
 */
let offset = 0;
let synced = false;

export function syncClock(serverIso: string) {
  const serverTime = Date.parse(serverIso);
  if (Number.isFinite(serverTime)) {
    offset = serverTime - Date.now();
    synced = true;
  }
}

/** Current time in ms, as the server would see it. */
export function serverNow() {
  return Date.now() + (synced ? offset : 0);
}
