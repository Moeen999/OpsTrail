import { Router } from 'express';
import { asyncHandler } from '../lib/errors.js';
import { computeStats } from '../services/stats.js';
import { sendDueReminders } from '../services/scheduler.js';

const router = Router();

// ?days=N controls how many days of history the chart gets (default 14, max 90)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const requested = Number.parseInt(req.query.days, 10);
    const historyDays = Math.min(Math.max(Number.isFinite(requested) ? requested : 14, 1), 90);
    const timezone = req.user.timezone || 'UTC';
    const stats = await computeStats({ historyDays, ownerId: req.user._id, timezone });

    // The dashboard asks for these numbers often, so this is also what keeps a
    // reminder on time on hosts whose scheduler only runs now and then.
    await sendDueReminders(req.user._id, { timezone, email: req.user.email, stats });

    res.json(stats);
  }),
);

export default router;
