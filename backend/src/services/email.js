import nodemailer from 'nodemailer';
import { config, emailConfigured } from '../config/env.js';
import { HttpError } from '../lib/errors.js';
import { formatMinutes, plural, longDate, shortDate } from '../lib/format.js';

let transport = null;

/** Non-secret view of the mail setup for the Settings page. */
export function emailStatus() {
  return {
    configured: emailConfigured(),
    host: config.smtp.host || null,
    port: config.smtp.port,
    secure: config.smtp.secure,
    from: config.smtp.from || null,
  };
}

function getTransport() {
  if (!emailConfigured()) return null;
  transport ??= nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.secure,
    auth: config.smtp.user && config.smtp.pass ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
  });
  return transport;
}

async function deliver(to, subject, html, text) {
  const mailer = getTransport();
  if (!mailer) {
    throw new HttpError(
      400,
      'Email is not configured. Add SMTP_HOST, EMAIL_FROM (and SMTP_USER / SMTP_PASS) to backend/.env, then restart the backend.',
    );
  }
  if (!to) {
    throw new HttpError(400, 'No reminder email address. Set one on the Settings page (or EMAIL_TO in backend/.env).');
  }
  try {
    const info = await mailer.sendMail({ from: config.smtp.from, to, subject, html, text });
    console.log(`[email] sent "${subject}" to ${to}`);
    return info;
  } catch (err) {
    console.error(`[email] failed to send "${subject}": ${err.message}`);
    throw new HttpError(502, `The mail server rejected the message: ${err.message}`);
  }
}

// ── Tiny template helpers ──────────────────────────────────────────────────

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const page = (body) => `<!doctype html>
<html lang="en">
<body style="margin:0;padding:0;background-color:#0f172a">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
    <tr>
      <td align="center" style="background-color:#0f172a;padding:32px 12px">
        <p style="${FONT};color:#94a3b8;font-size:12px;letter-spacing:.08em;text-transform:uppercase;margin:0 0 12px">DevOps Progress Tracker</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px">
          <tr>
            <td style="${FONT};font-size:15px;line-height:1.6;color:#0f172a;background-color:#ffffff;border-radius:12px;padding:32px">${body}</td>
          </tr>
        </table>
        <p style="${FONT};color:#64748b;font-size:12px;margin:16px 0 0">You can change or turn off these emails on the tracker's Settings page.</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

const heading = (text) => `<h1 style="margin:0 0 8px;font-size:22px;line-height:1.3;color:#0f172a">${esc(text)}</h1>`;
const para = (html) => `<p style="margin:0 0 16px;color:#334155">${html}</p>`;
const eyebrow = (text) => `<p style="margin:0 0 8px;font-size:12px;font-weight:600;color:#0891b2;text-transform:uppercase;letter-spacing:.06em">${esc(text)}</p>`;

/** "opened today" reads better than "open for 0 days". */
const openFor = (days) => (days === 0 ? 'opened today' : `open for ${plural(days, 'day')}`);

const statsGrid = (items) => `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:0 0 20px">
    <tr>
      ${items
        .map(
          ([label, value]) => `<td width="${Math.floor(100 / items.length)}%" style="padding:4px;vertical-align:top">
            <div style="background-color:#f1f5f9;border-radius:8px;padding:12px 8px;text-align:center">
              <div style="font-size:20px;font-weight:700;color:#0f172a">${esc(value)}</div>
              <div style="font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:.04em">${esc(label)}</div>
            </div>
          </td>`,
        )
        .join('')}
    </tr>
  </table>`;

const progressBar = (percent) => `
  <div style="height:8px;background-color:#e2e8f0;border-radius:999px;overflow:hidden;margin:0 0 20px">
    <div style="height:8px;width:${Math.max(0, Math.min(100, percent))}%;background-color:#10b981;border-radius:999px"></div>
  </div>`;

const section = (title, items, emptyText) => `
  <h2 style="margin:0 0 10px;font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:.06em">${esc(title)}</h2>
  ${
    items.length
      ? `<ul style="margin:0 0 24px;padding-left:20px;color:#334155">${items.map((item) => `<li style="margin:0 0 6px">${item}</li>`).join('')}</ul>`
      : `<p style="margin:0 0 24px;color:#94a3b8">${esc(emptyText)}</p>`
  }`;

const button = (url, label) => `
  <table role="presentation" cellspacing="0" cellpadding="0" style="margin:4px 0 8px">
    <tr>
      <td style="background-color:#0891b2;border-radius:8px">
        <a href="${esc(url)}" style="display:inline-block;padding:12px 22px;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px">${esc(label)}</a>
      </td>
    </tr>
  </table>`;

// ── Emails ─────────────────────────────────────────────────────────────────

export async function sendTestEmail(to) {
  const subject = 'OpsTrail: test email';
  const html = page(
    eyebrow('Test email') +
      heading('It works!') +
      para('Your mail settings are correct. Daily reminders and weekly summaries will arrive at this address.') +
      para(`<span style="color:#94a3b8;font-size:12px">Sent ${esc(new Date().toLocaleString('en-US'))}</span>`),
  );
  const text = 'OpsTrail: test email\n\nYour mail settings are correct. Daily reminders and weekly summaries will arrive at this address.';
  return deliver(to, subject, html, text);
}

export async function sendDailyReminderEmail(to, stats) {
  const { today, streak, overall, blockers } = stats;
  const goalMet = today.minutes >= today.goal;
  const remaining = Math.max(0, today.goal - today.minutes);
  const title = goalMet ? 'Daily goal reached — nice work' : 'Time for your DevOps study session';
  const intro = goalMet
    ? `You logged <strong>${formatMinutes(today.minutes)}</strong> today. Anything more is a bonus.`
    : `You have logged <strong>${
        today.minutes ? formatMinutes(today.minutes) : 'nothing'
      }</strong> today — <strong>${formatMinutes(remaining)}</strong> to go to hit your goal.${
        streak.current > 0 ? ` Your streak is at <strong>${plural(streak.current, 'day')}</strong>.` : ''
      }`;

  const html = page(
    eyebrow(`Daily check-in · ${longDate(stats.today.date)}`) +
      heading(title) +
      para(intro) +
      progressBar(overall.percent) +
      statsGrid([
        ['Overall progress', `${overall.percent}%`],
        ['Today', formatMinutes(today.minutes)],
        ['Streak', plural(streak.current, 'day')],
      ]) +
      section(
        'Up next',
        stats.upNext.map((t) => `<strong>${esc(t.title)}</strong><br /><span style="color:#64748b;font-size:13px">${esc(t.moduleTitle)}</span>`),
        'Nothing left in the roadmap — add a new topic to keep going.',
      ) +
      section(
        'Open blockers',
        blockers.recent.map(
          (b) => `<strong>${esc(b.title)}</strong><br /><span style="color:#64748b;font-size:13px">${openFor(b.daysOpen)}${
            b.topicTitle ? ` · ${esc(b.topicTitle)}` : ''
          }</span>`,
        ),
        'No blockers right now.',
      ) +
      button(config.appUrl, 'Open the tracker'),
  );

  const lines = [
    title,
    '',
    `Today: ${formatMinutes(today.minutes)} of ${formatMinutes(today.goal)} goal`,
    `Overall progress: ${overall.percent}% (${overall.done}/${overall.total} topics)`,
    `Streak: ${plural(streak.current, 'day')}`,
    '',
    'UP NEXT',
    ...(stats.upNext.length ? stats.upNext.map((t, i) => `${i + 1}. ${t.title} (${t.moduleTitle})`) : ['Nothing left in the roadmap.']),
    '',
    'OPEN BLOCKERS',
    ...(blockers.recent.length ? blockers.recent.map((b) => `- ${b.title} (${openFor(b.daysOpen)})`) : ['None']),
    '',
    `Open the tracker: ${config.appUrl}`,
  ];
  return deliver(to, `OpsTrail: ${title}`, html, lines.join('\n'));
}

export async function sendWeeklySummaryEmail(to, stats) {
  const { week, streak, overall, schedule, blockers } = stats;
  const pace = {
    ahead: "You're ahead of schedule",
    'on-track': "You're right on track",
    behind: "You've slipped behind the plan",
    unplanned: 'Your week in review',
  }[schedule.status];

  const completed = stats.completedThisWeek;
  const html = page(
    eyebrow(`Week in review · ${shortDate(week.start)} – ${shortDate(week.end)}`) +
      heading(pace) +
      para(
        `Overall progress is <strong>${overall.percent}%</strong>${
          schedule.expectedPercent !== null ? ` against a planned ${schedule.expectedPercent}%` : ''
        }. You studied <strong>${formatMinutes(week.minutes)}</strong> this week.`,
      ) +
      progressBar(overall.percent) +
      statsGrid([
        ['This week', formatMinutes(week.minutes)],
        ['Streak', plural(streak.current, 'day')],
        ['Topics done', String(completed.length)],
        ['Open blockers', String(blockers.open)],
      ]) +
      section(
        'Completed this week',
        completed.map((t) => `<strong>${esc(t.title)}</strong><br /><span style="color:#64748b;font-size:13px">${esc(t.moduleTitle)}</span>`),
        'No topics were completed this week.',
      ) +
      section(
        'Focus for next week',
        stats.upNext.map((t) => `<strong>${esc(t.title)}</strong><br /><span style="color:#64748b;font-size:13px">${esc(t.moduleTitle)}</span>`),
        'Nothing left in the roadmap.',
      ) +
      section(
        'Open blockers',
        blockers.recent.map((b) => `<strong>${esc(b.title)}</strong><br /><span style="color:#64748b;font-size:13px">${openFor(b.daysOpen)}</span>`),
        'No blockers right now.',
      ) +
      button(config.appUrl, 'Review my progress'),
  );

  const lines = [
    pace,
    '',
    `This week: ${formatMinutes(week.minutes)} of ${formatMinutes(week.goal)} goal`,
    `Overall progress: ${overall.percent}% (${overall.done}/${overall.total} topics)`,
    `Streak: ${plural(streak.current, 'day')}`,
    '',
    'COMPLETED THIS WEEK',
    ...(completed.length ? completed.map((t) => `- ${t.title} (${t.moduleTitle})`) : ['No topics were completed this week.']),
    '',
    'FOCUS FOR NEXT WEEK',
    ...(stats.upNext.length ? stats.upNext.map((t) => `- ${t.title} (${t.moduleTitle})`) : ['Nothing left in the roadmap.']),
    '',
    'OPEN BLOCKERS',
    ...(blockers.recent.length ? blockers.recent.map((b) => `- ${b.title} (${openFor(b.daysOpen)})`) : ['None']),
    '',
    `Open the tracker: ${config.appUrl}`,
  ];
  return deliver(to, `OpsTrail: week in review (${shortDate(week.start)} – ${shortDate(week.end)})`, html, lines.join('\n'));
}
