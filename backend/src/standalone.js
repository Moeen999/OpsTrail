import http from 'node:http';
import mongoose from 'mongoose';
import { Server } from 'socket.io';
import { config } from './config/env.js';
import { ensureConnected } from './db/mongodb.js';
import { createApp } from './create-app.js';
import { onChange } from './lib/events.js';
import { verifyToken } from './lib/tokens.js';
import { startScheduler, stopScheduler } from './services/scheduler.js';

// Entry point for long-running servers (local dev, a VM, a container): the
// real-time socket and the once-a-minute reminder check live here.
// On Vercel the serverless entry in src/index.js is used instead.

const server = http.createServer(createApp({ realtime: true }));

// Real-time channel. A browser presents its sign-in token when connecting and
// only ever hears about changes to its own account.
const io = new Server(server);
io.use((socket, next) => {
  const claims = verifyToken(socket.handshake.auth?.token, config.jwtSecret);
  if (!claims) return next(new Error('unauthorized'));
  socket.data.userId = claims.sub;
  return next();
});
io.on('connection', (socket) => socket.join(`user:${socket.data.userId}`));
onChange((event) => io.to(`user:${event.owner}`).emit('changed', { entity: event.entity, at: event.at }));

server.listen(config.port, () => {
  console.log(`[server] OpsTrail API ready on http://localhost:${config.port}`);
  console.log(`[server] health check      http://localhost:${config.port}/api/health`);
});

// Connect in the background and retry forever, so the app survives a database restart.
async function start() {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await ensureConnected();
      break;
    } catch (err) {
      console.error(`[db] connection attempt ${attempt} failed: ${err.message}`);
      console.error('[db] is MongoDB running?  Windows: "net start MongoDB"  |  Linux: "sudo systemctl start mongod"');
      console.error('[db] retrying in 5s...');
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }
  startScheduler();
}
start();

function shutdown(signal) {
  console.log(`[server] ${signal} received — shutting down`);
  stopScheduler();
  io.close(() => {
    mongoose.connection
      .close(false)
      .catch(() => {})
      .finally(() => process.exit(0));
  });
  // Do not hang forever on stubborn connections.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
