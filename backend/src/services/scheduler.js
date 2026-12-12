import { User } from '../models/User.js';
import { Settings, getSettings } from '../models/Settings.js';
import { emailConfigured } from '../config/env.js';
import { addDays, zonedParts } from '../lib/dates.js';
import { computeStats } from './stats.js';
import { sendDailyReminderEmail, sendWeeklySummaryEmail } from './email.js';

let timer = null;

async function runSafely(label, job) {
  try {
    console.log(`[email] ${label}: ${JSON.stringify(await job())}`);
  } catch (err) {
    console.error(`[email] ${label} failed: ${err.message}`);
  }
}

const toTime = (value) => String(value ?? '').split(':').map(Number);
const minutesOf = (time) => {
  const [hour, minute] = toTime(time);
  return hour * 60 + minute;
};
/** Days since Monday (weeks start there), from a 0 = Sunday weekday number. */
const intoWeek = (day) => (day + 6) % 7;

/**
 * What one account may receive right now.
 *
 * The per-minute tick (`exact`) waits for the very minute a person chose.
 * Every other caller sends as soon as that time has passed today, so a run
 * that is late or skipped is caught up by the next one.
 */
function dueReminders(reminder, local, { exact = false } = {}) {
  const reached = (time) => {
    if (!exact) return local.hour * 60 + local.minute >= minutesOf(time);
    const [hour, minute] = toTime(time);
    return local.hour === hour && local.minute === minute;
  };
  return {
    daily: Boolean(reminder.dailyEnabled) && reached(reminder.dailyTime),
    weekly:
      Boolean(reminder.weeklyEnabled) &&
      reached(reminder.weeklyTime) &&
      (exact ? local.weekday === reminder.weeklyDay : intoWeek(reminder.weeklyDay) <= intoWeek(local.weekday)),
  };
}

// No address of their own? The account's email is used.
const withAddress = (owned, email) => {
  const settings = owned.toObject ? owned.toObject() : owned;
  return settings.reminder.email ? settings : { ...settings, reminder: { ...settings.reminder, email } };
};

/** Sends what `due` lists for one account. One failure never stops the rest. */
async function sendWhatIsDue(settings, due, options, result) {
  const attempt = async (kind, send) => {
    try {
      if ((await send(settings, options)).sent) result[kind] += 1;
    } catch (err) {
      result.failed += 1;
      console.error(`[email] ${kind} reminder failed for one account: ${err.message}`);
    }
  };
  if (due.daily) await attempt('daily', sendDailyReminder);
  if (due.weekly) await attempt('weekly', sendWeeklySummary);
}

/**
 * Looks at every account and sends whatever reminders are due right now, in
 * each person's own time zone.
 *
 * - Long-running servers call it once a minute with `exact: true`.
 * - Scheduled jobs (Vercel Cron, see vercel.json) call it without options, as
 *   often as the host allows: their clock cannot match everyone's chosen time,
 *   so each run sends everything whose time has passed and has not gone out
 *   yet. A run that is late, skipped or doubled is therefore harmless.
 */
export async function checkReminders({ exact = false, force = false } = {}) {
  const result = { checked: 0, daily: 0, weekly: 0, failed: 0 };
  if (!emailConfigured()) return { ...result, skipped: 'email-not-configured' };

  const now = new Date();
  const all = await Settings.find().lean();
  const users = await User.find({ _id: { $in: all.map((s) => s.owner) } }, 'timezone email').lean();
  const userOf = new Map(users.map((u) => [String(u._id), u]));

  for (const owned of all) {
    const user = userOf.get(String(owned.owner));
    if (!user) continue;
    const timezone = user.timezone || 'UTC';
    const local = zonedParts(now, timezone);
    const due = dueReminders(owned.reminder, local, { exact });
    if (!due.daily && !due.weekly) continue;

    result.checked += 1;
    await sendWhatIsDue(withAddress(owned, user.email), due, { timezone, todayKey: local.dateKey, force }, result);
  }
  return result;
}

/**
 * The app's own check. The dashboard asks for its numbers often, and this runs
 * on the way, so a reminder arrives on the minute even on hosts whose
 * scheduler only runs now and then. Pass `stats` when they were just computed.
 */
export async function sendDueReminders(ownerId, { timezone, email, stats } = {}) {
  const result = { daily: 0, weekly: 0, failed: 0 };
  if (!emailConfigured()) return result;

  const owned = await getSettings(ownerId);
  const local = zonedParts(new Date(), timezone);
  const due = dueReminders(owned.reminder, local);
  if (due.daily || due.weekly) {
    await sendWhatIsDue(withAddress(owned, email), due, { timezone, todayKey: local.dateKey, stats }, result);
  }
  return result;
}

/**
 * Daily nudge for one account. Skipped when it already went out today or the
 * goal is met (unless `force`), so the inbox only fills when it is useful.
 */
export async function sendDailyReminder(settings, { timezone, todayKey: dayKey, force = false, stats } = {}) {
  const to = settings.reminder.email;
  if (!to) return { sent: false, reason: 'No reminder email address configured. Set one in Settings.' };

  // Cheap check first: nothing else is needed once today's reminder went out.
  const alreadySent = { sent: false, reason: "Today's reminder was already sent." };
  if (!force && settings.lastDailyReminder === dayKey) return alreadySent;
  const progress = stats ?? (await computeStats({ ownerId: settings.owner, timezone }));
  if (!force && progress.today.minutes >= progress.today.goal) {
    return { sent: false, reason: 'Daily goal already met - no reminder needed.' };
  }

  if (!force) {
    // Mark it first, so a second check arriving while this one is sending
    // (another tab, a scheduled job) sees it as done and stops.
    const claimed = await Settings.updateOne(
      { _id: settings._id, lastDailyReminder: { $ne: dayKey } },
      { $set: { lastDailyReminder: dayKey } },
    );
    if (claimed.modifiedCount === 0) return alreadySent;
  }
  try {
    await sendDailyReminderEmail(to, progress);
  } catch (err) {
    // Take the mark back, so a later check tries again.
    if (!force) await Settings.updateOne({ _id: settings._id }, { $set: { lastDailyReminder: settings.lastDailyReminder || '' } });
    throw err;
  }
  if (force) await Settings.updateOne({ _id: settings._id }, { $set: { lastDailyReminder: dayKey } });
  return { sent: true, to };
}

/** Weekly progress summary for one account. Sent at most once per week unless `force`. */
export async function sendWeeklySummary(settings, { timezone, force = false, stats } = {}) {
  const to = settings.reminder.email;
  if (!to) return { sent: false, reason: 'No reminder email address configured. Set one in Settings.' };

  const alreadySent = { sent: false, reason: "This week's summary was already sent." };
  // Cheap check first, without computing any numbers.
  const today = zonedParts(new Date(), timezone);
  if (!force && settings.lastWeeklySummary === addDays(today.dateKey, -intoWeek(today.weekday))) return alreadySent;

  const progress = stats ?? (await computeStats({ ownerId: settings.owner, timezone }));
  const weekStart = progress.week.start;
  if (!force && settings.lastWeeklySummary === weekStart) return alreadySent;

  if (!force) {
    // Mark it first: see sendDailyReminder.
    const claimed = await Settings.updateOne(
      { _id: settings._id, lastWeeklySummary: { $ne: weekStart } },
      { $set: { lastWeeklySummary: weekStart } },
    );
    if (claimed.modifiedCount === 0) return alreadySent;
  }
  try {
    await sendWeeklySummaryEmail(to, progress);
  } catch (err) {
    if (!force) await Settings.updateOne({ _id: settings._id }, { $set: { lastWeeklySummary: settings.lastWeeklySummary || '' } });
    throw err;
  }
  if (force) await Settings.updateOne({ _id: settings._id }, { $set: { lastWeeklySummary: weekStart } });
  return { sent: true, to };
}

/** Starts the once-a-minute check on long-running servers. */
export function startScheduler() {
  if (timer) return;
  timer = setInterval(() => runSafely('reminder check', () => checkReminders({ exact: true })), 60_000);
  timer.unref?.();
  console.log(
    `[email] reminder check runs every minute (${emailConfigured() ? 'SMTP configured' : 'SMTP not configured — nothing will be sent'})`,
  );
}

export function stopScheduler() {
  if (timer) clearInterval(timer);
  timer = null;
}
