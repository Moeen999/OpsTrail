import { Router } from 'express';
import { config } from '../config/env.js';
import { asyncHandler } from '../lib/errors.js';
import { getSettings } from '../models/Settings.js';
import { todayKey } from '../lib/dates.js';
import { emailStatus, sendTestEmail } from '../services/email.js';
import { sendDailyReminder, sendWeeklySummary } from '../services/scheduler.js';

const router = Router();

// An empty reminder address means "use the account email" (see Settings).
const addressOf = (settings, user) => settings.reminder.email || user.email;

router.get(
  '/status',
  asyncHandler(async (req, res) => {
    const settings = await getSettings(req.user._id);
    res.json({ ...emailStatus(), recipient: addressOf(settings, req.user), appUrl: config.appUrl });
  }),
);

router.post(
  '/test',
  asyncHandler(async (req, res) => {
    const settings = await getSettings(req.user._id);
    const to = addressOf(settings, req.user);
    const info = await sendTestEmail(to);
    res.json({ ok: true, to, messageId: info.messageId });
  }),
);

// "Send now" buttons: they bypass the once-per-day / once-per-week guard.
router.post(
  '/daily',
  asyncHandler(async (req, res) => {
    const settings = await getSettings(req.user._id);
    const result = await sendDailyReminder(settings, {
      timezone: req.user.timezone,
      todayKey: todayKey(req.user.timezone),
      force: true,
    });
    if (!result.sent) return res.status(400).json({ message: result.reason });
    res.json(result);
  }),
);

router.post(
  '/weekly',
  asyncHandler(async (req, res) => {
    const settings = await getSettings(req.user._id);
    const result = await sendWeeklySummary(settings, { timezone: req.user.timezone, force: true });
    if (!result.sent) return res.status(400).json({ message: result.reason });
    res.json(result);
  }),
);

export default router;
