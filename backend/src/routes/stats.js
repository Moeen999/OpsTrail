import { Router } from 'express';
import { asyncHandler } from '../lib/errors.js';
import { computeStats } from '../services/stats.js';

const router = Router();

// ?days=N controls how many days of history the chart gets (default 14, max 90)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const requested = Number.parseInt(req.query.days, 10);
    const historyDays = Math.min(Math.max(Number.isFinite(requested) ? requested : 14, 1), 90);
    res.json(
      await computeStats({
        historyDays,
        ownerId: req.user._id,
        timezone: req.user.timezone || 'UTC',
      }),
    );
  }),
);

export default router;
