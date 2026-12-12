import mongoose from 'mongoose';
import { config } from '../config/env.js';

// Never print credentials.
const redact = (uri) => uri.replace(/\/\/([^:/@]+):([^@]+)@/, '//$1:***@');

let connecting = null;

/**
 * Makes sure MongoDB is connected and returns the connection. Safe to call on
 * every request: it is a no-op once connected, and concurrent callers share
 * the same connection attempt. This also works on serverless hosts, where the
 * connection has to be (re)established from inside a request.
 */
export async function ensureConnected() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  connecting ??= mongoose
    .connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 })
    .then(() => {
      console.log(`[db] connected to ${redact(config.mongoUri)}`);
      return mongoose.connection;
    })
    .finally(() => {
      connecting = null;
    });
  return connecting;
}
