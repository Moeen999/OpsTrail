import { timingSafeEqual } from 'node:crypto';
import { User } from '../models/User.js';
import { config } from '../config/env.js';
import { verifyToken } from './tokens.js';
import { asyncHandler } from './errors.js';

/**
 * Resolves the signed-in account from the "Authorization: Bearer <token>"
 * header and attaches it as `req.user`. Every protected route and every query
 * is scoped to that account.
 */
export const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const claims = verifyToken(token, config.jwtSecret);
  const user = claims ? await User.findById(claims.sub) : null;
  if (!user) {
    return res.status(401).json({ message: 'Please sign in to continue.', code: 'UNAUTHENTICATED' });
  }
  req.user = user;
  return next();
});

const buckets = new Map();

/** In-memory rate limit per IP address (for sign-in / registration attempts). */
export function rateLimit({ max, windowMs }) {
  return (req, res, next) => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (buckets.size > 5000) {
      for (const [id, entry] of buckets) if (entry.resetAt <= now) buckets.delete(id);
    }
    if (bucket.count > max) {
      res.setHeader('Retry-After', Math.ceil((bucket.resetAt - now) / 1000));
      return res.status(429).json({ message: 'Too many attempts. Try again in a few minutes.' });
    }
    return next();
  };
}

export const authLimiter = () => rateLimit({ max: 30, windowMs: 15 * 60_000 });

/** Only scheduled jobs that know CRON_SECRET may call this route. */
export const requireCronSecret = (req, res, next) => {
  if (!config.cronSecret) return res.status(404).json({ message: 'Not found' });
  const header = req.headers.authorization || '';
  const expected = Buffer.from(config.cronSecret);
  const given = Buffer.from(header.startsWith('Bearer ') ? header.slice(7).trim() : '');
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  return next();
};
