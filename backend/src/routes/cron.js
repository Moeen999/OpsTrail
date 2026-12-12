import { Router } from 'express';
import { asyncHandler } from '../lib/errors.js';
import { requireCronSecret } from '../lib/auth.js';
import { checkReminders } from '../services/scheduler.js';

const router = Router();

/**
 * Called by scheduled jobs on hosting platforms (Vercel Cron, see vercel.json):
 *   GET /api/cron/reminders   with "Authorization: Bearer <CRON_SECRET>"
 *
 * Vercel's free plan runs it once a day, so this sends everything that is
 * still owed — the daily reminder of anyone who has not met their goal yet,
 * and the weekly summary once its day of the week has come — rather than
 * waiting for an exact time.
 */
router.get(
  '/reminders',
  requireCronSecret,
  asyncHandler(async (_req, res) => {
    res.json(await checkReminders({ catchUp: true }));
  }),
);

export default router;
