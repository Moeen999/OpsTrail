import express, { Router } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import mongoose from 'mongoose';
import { config, emailConfigured } from './config/env.js';
import { HttpError } from './lib/errors.js';
import { ensureConnected } from './db/mongodb.js';
import { requireAuth } from './lib/auth.js';
import authRouter from './routes/auth.js';
import cronRouter from './routes/cron.js';
import modulesRouter from './routes/modules.js';
import topicsRouter from './routes/topics.js';
import blockersRouter from './routes/blockers.js';
import sessionsRouter from './routes/sessions.js';
import settingsRouter from './routes/settings.js';
import emailRouter from './routes/email.js';
import statsRouter from './routes/stats.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const frontendDist = path.resolve(here, '../../frontend/dist');

// The configured frontend origins, plus any local dev server.
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const isAllowedOrigin = (origin) =>
  !origin || config.clientOrigins.includes(origin) || LOCAL_ORIGIN.test(origin);

// Every route below the health check needs the database. Connecting here, on
// demand, is what makes the first request to a fresh server (for example a
// serverless instance that has just woken up) wait for the connection instead
// of running without one.
const requireDB = (req, res, next) =>
  ensureConnected()
    .then(() => next())
    .catch(() => res.status(503).json({ message: 'The database cannot be reached right now. Please try again in a moment.' }));

/**
 * Puts the whole API on an Express app: middleware, the routes and the error
 * handler.
 *
 * @param {import('express').Express} app
 * @param {{ realtime?: boolean }} [options]  `realtime` is false on serverless
 *   hosts, where there is no long-lived process to hold a socket connection.
 */
export function mountApi(app, { realtime = true } = {}) {
  app.disable('x-powered-by');
  // Trust the first proxy so req.ip is the real client behind a host's proxy
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'", 'ws:', 'wss:'],
          objectSrc: ["'none'"],
          frameAncestors: ["'self'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
        },
      },
    }),
  );
  app.use(cors({ origin: (origin, cb) => cb(null, isAllowedOrigin(origin)) }));
  app.use(express.json({ limit: '1mb' }));

  // Public. OK only once the database answers — use it as a readiness probe.
  app.get('/api/health', async (req, res) => {
    let dbUp = mongoose.connection.readyState === 1;
    if (!dbUp) {
      try {
        await ensureConnected();
        dbUp = true;
      } catch {
        dbUp = false;
      }
    }
    res.status(dbUp ? 200 : 503).json({
      status: dbUp ? 'ok' : 'degraded',
      database: dbUp ? 'up' : 'down',
      realtime,
      email: emailConfigured() ? 'configured' : 'not-configured',
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  const api = Router();
  api.use(requireDB);
  // Public: creating an account and signing in (protected routes inside check the token themselves)
  api.use('/auth', authRouter);
  // Scheduled jobs authenticate with CRON_SECRET
  api.use('/cron', cronRouter);
  // Everything below belongs to one signed-in account
  api.use(requireAuth);
  api.use('/modules', modulesRouter);
  api.use('/topics', topicsRouter);
  api.use('/blockers', blockersRouter);
  api.use('/sessions', sessionsRouter);
  api.use('/settings', settingsRouter);
  api.use('/email', emailRouter);
  api.use('/stats', statsRouter);
  api.use((req, res) => res.status(404).json({ message: `No such endpoint: ${req.method} /api${req.path}` }));
  app.use('/api', api);

  // Single-server deployment: serve the built frontend and fall back to it so
  // client-side routes like /roadmap work on a refresh.
  if (existsSync(path.join(frontendDist, 'index.html'))) {
    app.use(express.static(frontendDist));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return next();
      res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof HttpError) return res.status(err.status).json({ message: err.message });
    if (err.name === 'CastError') return res.status(404).json({ message: 'Not found' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON in request body' });
    if (err.code === 11000) return res.status(409).json({ message: 'That already exists.' });
    console.error('[error]', err);
    res.status(500).json({ message: 'Something went wrong on the server' });
  });

  return app;
}

/** A ready-made app, used by the standalone server in standalone.js. */
export const createApp = (options) => mountApi(express(), options);
