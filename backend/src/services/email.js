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
    throw new HttpError(400, 'No reminder email address. Set one on the Settings page.');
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
//
// The emails are dark from the start, in the app's own colours, and every text
// colour is chosen to read clearly on its background. A light design gets
// partly recoloured by mail apps in dark mode — backgrounds turn dark while
// dark text stays dark — which made it unreadable.

const FONT = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const C = {
  page: '#0f172a',
  card: '#1e293b',
  line: '#334155',
  tile: '#0f172a',
  text: '#f8fafc',
  body: '#e2e8f0',
  muted: '#94a3b8',
  accent: '#22d3ee',
  onAccent: '#082f49',
};
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const page = (body) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <title>OpsTrail</title>
</head>
<body style="margin:0;padding:0;background-color:${C.page}">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
    <tr>
      <td align="center" style="background-color:${C.page};padding:32px 12px">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px">
          <tr>
            <td style="${FONT};font-size:16px;line-height:1.6;color:${C.body};background-color:${C.card};border:1px solid ${C.line};border-radius:14px;padding:32px 24px">
              <p style="margin:0 0 24px;font-size:18px;font-weight:700;line-height:1.2;color:${C.text}">Ops<span style="color:${C.accent}">Trail</span></p>
              ${body}
            </td>
          </tr>
        </table>
        <p style="${FONT};color:${C.muted};font-size:12px;line-height:1.6;margin:16px 0 0">You can change or turn off these emails on the Settings page of the tracker.</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

const heading = (text) => `<h1 style="margin:0 0 10px;font-size:24px;line-height:1.25;font-weight:700;color:${C.text}">${esc(text)}</h1>`;
const para = (html) => `<p style="margin:0 0 20px;color:${C.body}">${html}</p>`;
const eyebrow = (text) =>
  `<p style="margin:0 0 10px;font-size:12px;font-weight:700;color:${C.accent};text-transform:uppercase;letter-spacing:.08em">${esc(text)}</p>`;
/** The smaller, quieter second line of a list item. */
const sub = (text) => `<span style="color:${C.muted};font-size:14px">${text}</span>`;

/** "opened today" reads better than "open for 0 days". */
const openFor = (days) => (days === 0 ? 'opened today' : `open for ${plural(days, 'day')}`);

const topicLine = (t) => `<strong>${esc(t.title)}</strong><br />${sub(esc(t.moduleTitle))}`;
const blockerLine = (b) => `<strong>${esc(b.title)}</strong><br />${sub(esc([openFor(b.daysOpen), b.topicTitle].filter(Boolean).join(' · ')))}`;

const statsGrid = (items) => `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:0 0 24px">
    <tr>
      ${items
        .map(
          ([label, value]) => `<td width="${Math.floor(100 / items.length)}%" style="padding:4px;vertical-align:top">
            <div style="background-color:${C.tile};border:1px solid ${C.line};border-radius:10px;padding:14px 6px;text-align:center">
              <div style="font-size:22px;font-weight:700;line-height:1.2;color:${C.text}">${esc(value)}</div>
              <div style="font-size:11px;font-weight:600;color:${C.muted};text-transform:uppercase;letter-spacing:.04em">${esc(label)}</div>
            </div>
          </td>`,
        )
        .join('')}
    </tr>
  </table>`;

/** A dark track with a bright fill, so an empty bar looks empty. */
const progressBar = (percent) => `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 24px">
    <tr>
      <td style="vertical-align:middle">
        <div style="height:10px;background-color:${C.line};border-radius:999px;overflow:hidden">
          <div style="height:10px;width:${Math.max(0, Math.min(100, percent))}%;background-color:${C.accent};border-radius:999px"></div>
        </div>
      </td>
      <td width="56" align="right" style="vertical-align:middle;padding-left:12px">
        <span style="font-size:15px;font-weight:700;color:${C.text};white-space:nowrap">${Math.round(percent)}%</span>
      </td>
    </tr>
  </table>`;

const section = (title, items, emptyText) => `
  <h2 style="margin:0 0 12px;font-size:12px;font-weight:700;color:${C.muted};text-transform:uppercase;letter-spacing:.08em">${esc(title)}</h2>
  ${
    items.length
      ? `<ul style="margin:0 0 24px;padding-left:20px;color:${C.accent}">${items
          .map((item) => `<li style="margin:0 0 10px"><span style="color:${C.text}">${item}</span></li>`)
          .join('')}</ul>`
      : `<p style="margin:0 0 24px;color:${C.muted}">${esc(emptyText)}</p>`
  }`;

const button = (url, label) => `
  <table role="presentation" cellspacing="0" cellpadding="0" style="margin:4px 0 8px">
    <tr>
      <td style="background-color:${C.accent};border-radius:10px">
        <a href="${esc(url)}" style="display:inline-block;padding:13px 24px;color:${C.onAccent};text-decoration:none;font-weight:700;font-size:16px">${esc(label)}</a>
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
      para(sub(`Sent ${esc(new Date().toLocaleString('en-US'))}`)),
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
      section('Up next', stats.upNext.map(topicLine), 'Nothing left in the roadmap — add a new topic to keep going.') +
      section('Open blockers', blockers.recent.map(blockerLine), 'No blockers right now.') +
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
      section('Completed this week', completed.map(topicLine), 'No topics were completed this week.') +
      section('Focus for next week', stats.upNext.map(topicLine), 'Nothing left in the roadmap.') +
      section('Open blockers', blockers.recent.map(blockerLine), 'No blockers right now.') +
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
