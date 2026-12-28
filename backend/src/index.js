// Entry point for Vercel. The whole API runs there as one serverless function:
// Vercel looks for a file named app, index or server (at the project root or in
// src/) that imports express and exports the app as its default — this is it.
//
// There is no long-lived process on that host, so there is no real-time socket
// (the frontend refreshes on a timer instead) and reminders are triggered by
// the cron in vercel.json calling /api/cron/reminders.
import express from 'express';
import { mountApi } from './create-app.js';
import { ensureConnected } from './db/mongodb.js';

// Start opening the database connection as soon as the instance wakes up, so
// the first request does not have to wait for all of it.
ensureConnected().catch(() => {});

export default mountApi(express(), { realtime: false });
