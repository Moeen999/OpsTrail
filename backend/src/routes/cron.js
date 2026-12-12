import { Router } from 'express';
import { asyncHandler } from '../lib/errors.js';
import { requireCronSecret } from '../lib/auth.js';
import { checkReminders } from '../services/scheduler.js';

const router = Router();

/**
 * Called by scheduled jobs (Vercel Cron, see vercel.json) and by anything
 * else that knows the secret:
 *   GET /api/cron/reminders   with "Authorization: Bearer <CRON_SECRET>"
 *
 * Every run sends the reminders whose time has come and that have not gone
 * out yet. It does not matter how often the host calls it, nor that Vercel's
 * free plan starts each run at an unpredictable minute of its quarter-hour.
 */
router.get(
  '/reminders',
  requireCronSecret,
  asyncHandler(async (_req, res) => {
    res.json(await checkReminders());
  }),
);

export default router;
