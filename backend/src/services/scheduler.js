import { User } from '../models/User.js';
import { Settings } from '../models/Settings.js';
import { emailConfigured } from '../config/env.js';
import { zonedParts } from '../lib/dates.js';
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

/**
 * Looks at every account and sends whatever reminders are due now, in each
 * person's own time zone.
 *
 * - Long-running servers call it once a minute with `matchMinutes: true`, so
 *   reminders go out at the exact time people chose.
 * - Hosts with scheduled jobs call it with `catchUp: true`. Vercel's free plan
 *   runs a job once a day, which cannot match everyone's chosen time, so each
 *   run sends whatever is still owed today and this week instead.
 */
export async function checkReminders({ matchMinutes = false, catchUp = false, force = false } = {}) {
  const result = { checked: 0, daily: 0, weekly: 0 };
  if (!emailConfigured()) return { ...result, skipped: 'email-not-configured' };

  const now = new Date();
  const all = await Settings.find().lean();
  const users = await User.find({ _id: { $in: all.map((s) => s.owner) } }, 'timezone email').lean();
  const userOf = new Map(users.map((u) => [String(u._id), u]));
  // Days since Monday (weeks start there), from a 0 = Sunday weekday number.
  const intoWeek = (day) => (day + 6) % 7;

  for (const owned of all) {
    const user = userOf.get(String(owned.owner));
    if (!user) continue;
    const timezone = user.timezone || 'UTC';
    const local = zonedParts(now, timezone);
    const reminder = owned.reminder;
    // No address of their own? The account's email is used.
    const settings = reminder.email ? owned : { ...owned, reminder: { ...reminder, email: user.email } };
    const due = (enabled, time) => {
      if (!enabled) return false;
      if (catchUp) return true;
      const [hour, minute] = toTime(time);
      return local.hour === hour && (!matchMinutes || local.minute === minute);
    };
    // In catch-up mode the weekly summary waits only for its day of the week.
    const weeklyDue =
      due(reminder.weeklyEnabled, reminder.weeklyTime) &&
      (catchUp ? intoWeek(reminder.weeklyDay) <= intoWeek(local.weekday) : local.weekday === reminder.weeklyDay);

    let dueToday = false;
    const options = { timezone, todayKey: local.dateKey, force };
    if (due(reminder.dailyEnabled, reminder.dailyTime)) {
      dueToday = true;
      if ((await sendDailyReminder(settings, options)).sent) result.daily += 1;
    }
    if (weeklyDue) {
      dueToday = true;
      if ((await sendWeeklySummary(settings, options)).sent) result.weekly += 1;
    }
    if (dueToday) result.checked += 1;
  }
  return result;
}

/**
 * Daily nudge for one account. Skipped when it already went out today or the
 * goal is met (unless `force`), so the inbox only fills when it is useful.
 */
export async function sendDailyReminder(settings, { timezone, todayKey: dayKey, force = false }) {
  const to = settings.reminder.email;
  if (!to) return { sent: false, reason: 'No reminder email address configured. Set one in Settings.' };

  // Cheap check first: nothing else is needed once today’s reminder went out.
  if (!force && settings.lastDailyReminder === dayKey) return { sent: false, reason: 'Today’s reminder was already sent.' };
  const stats = await computeStats({ ownerId: settings.owner, timezone });
  if (!force && stats.today.minutes >= stats.today.goal) {
    return { sent: false, reason: 'Daily goal already met — no reminder needed.' };
  }

  await sendDailyReminderEmail(to, stats);
  await Settings.updateOne({ _id: settings._id }, { $set: { lastDailyReminder: dayKey } });
  return { sent: true, to };
}

/** Weekly progress summary for one account. Sent at most once per week unless `force`. */
export async function sendWeeklySummary(settings, { timezone, force = false }) {
  const to = settings.reminder.email;
  if (!to) return { sent: false, reason: 'No reminder email address configured. Set one in Settings.' };

  const stats = await computeStats({ ownerId: settings.owner, timezone });
  if (!force && settings.lastWeeklySummary === stats.week.start) {
    return { sent: false, reason: 'This week’s summary was already sent.' };
  }

  await sendWeeklySummaryEmail(to, stats);
  await Settings.updateOne({ _id: settings._id }, { $set: { lastWeeklySummary: stats.week.start } });
  return { sent: true, to };
}

/** Starts the once-a-minute check on long-running servers. */
export function startScheduler() {
  if (timer) return;
  timer = setInterval(() => runSafely('reminder check', () => checkReminders({ matchMinutes: true })), 60_000);
  timer.unref?.();
  console.log(
    `[email] reminder check runs every minute (${emailConfigured() ? 'SMTP configured' : 'SMTP not configured — nothing will be sent'})`,
  );
}

export function stopScheduler() {
  if (timer) clearInterval(timer);
  timer = null;
}
