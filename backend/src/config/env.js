import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

// Always load backend/.env, no matter which directory the process was started from.
const configDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(configDir, '../../.env'), quiet: true });

const str = (value, fallback = '') => (value === undefined || value === '' ? fallback : value);

const int = (value, fallback) => {
  const parsed = Number.parseInt(str(value, ''), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const bool = (value) => value === 'true' || value === '1';

const jwtSecret = str(process.env.JWT_SECRET);
if (!jwtSecret) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET is not set. Add a long random string to the environment and restart.');
  }
  console.warn('[auth] JWT_SECRET is not set — using an insecure development secret. Never deploy like this.');
}

export const config = {
  isProduction: process.env.NODE_ENV === 'production',
  port: int(process.env.PORT, 5000),
  mongoUri: str(process.env.MONGODB_URI, 'mongodb://127.0.0.1:27017/opstrail'),
  // Comma-separated list of the frontend origins allowed to call the API
  clientOrigins: str(process.env.CLIENT_ORIGIN, 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  // URL the app is opened at (used for links inside reminder emails)
  appUrl: str(process.env.APP_URL, 'http://localhost:5173'),
  // Set SEED_ROADMAP=false and new accounts start with an empty roadmap
  seedRoadmap: !['false', '0'].includes(str(process.env.SEED_ROADMAP)),
  // Signs login sessions
  jwtSecret: jwtSecret || 'opstrail-insecure-development-secret',
  tokenTtlSeconds: int(process.env.JWT_EXPIRES_SECONDS, 30 * 24 * 60 * 60),
  // Protects the /api/cron endpoint (used by scheduled jobs on hosting platforms)
  cronSecret: str(process.env.CRON_SECRET),
  smtp: {
    host: str(process.env.SMTP_HOST),
    port: int(process.env.SMTP_PORT, 587),
    secure: bool(process.env.SMTP_SECURE),
    user: str(process.env.SMTP_USER),
    pass: str(process.env.SMTP_PASS),
    from: str(process.env.EMAIL_FROM),
  },
};

/** Email can only be sent when a mail server and a sender are configured. */
export function emailConfigured() {
  return Boolean(config.smtp.host && config.smtp.from);
}
