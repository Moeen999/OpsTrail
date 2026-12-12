/**
 * Renders the daily reminder and the weekly summary for one account and saves
 * them as HTML files to open in a browser. Nothing is sent — the mail
 * transport is replaced with a fake one — so this is safe to run at any time,
 * even before SMTP is configured.
 *
 *   npm run email:preview                    first account in the database
 *   PREVIEW_USER=you@mail.com npm run email:preview   …or a specific one
 *
 * Output: tmp/email-preview/daily.html and tmp/email-preview/weekly.html
 */
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import nodemailer from 'nodemailer';

const outDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../tmp/email-preview');

// The email service refuses to run without a mail host, and it reads the
// environment when it is first imported — so satisfy it before importing.
process.env.SMTP_HOST ||= 'preview.invalid';
process.env.EMAIL_FROM ||= 'OpsTrail <preview@localhost>';

const captured = [];
nodemailer.createTransport = () => ({
  sendMail: async (mail) => {
    captured.push(mail);
    return { messageId: `<preview-${captured.length}@localhost>` };
  },
});

const { ensureConnected } = await import('../src/db/mongodb.js');
const { User } = await import('../src/models/User.js');
const { getSettings } = await import('../src/models/Settings.js');
const { computeStats } = await import('../src/services/stats.js');
const { sendDailyReminderEmail, sendWeeklySummaryEmail } = await import('../src/services/email.js');

await ensureConnected();
const user = process.env.PREVIEW_USER
  ? await User.findOne({ email: process.env.PREVIEW_USER.toLowerCase() })
  : await User.findOne().sort({ createdAt: 1 });

if (!user) {
  console.log('[preview] No accounts yet — create one in the app first.');
  process.exit(0);
}

const settings = await getSettings(user._id);
const stats = await computeStats({ ownerId: user._id, timezone: user.timezone });
const to = settings.reminder.email || user.email;

await sendDailyReminderEmail(to, stats);
await sendWeeklySummaryEmail(to, stats);

await mkdir(outDir, { recursive: true });
const files = ['daily.html', 'weekly.html'];
await Promise.all(captured.map((mail, index) => writeFile(path.join(outDir, files[index]), mail.html, 'utf8')));

console.log(`[preview] account: ${user.name} <${user.email}> (${user.timezone})`);
captured.forEach((mail, index) => console.log(`[preview]   ${files[index]}  "${mail.subject}"`));
console.log(`[preview] written to ${outDir}`);

await mongoose.disconnect();
