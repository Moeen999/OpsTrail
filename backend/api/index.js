// Vercel serverless entry: every request is handled by the Express app.
// There is no long-lived process here, so there is no real-time socket (the
// frontend refreshes on a timer instead) and reminders are triggered by the
// cron in vercel.json calling /api/cron/reminders.
import { createApp } from '../src/app.js';

const app = createApp({ realtime: false });

export default app;
