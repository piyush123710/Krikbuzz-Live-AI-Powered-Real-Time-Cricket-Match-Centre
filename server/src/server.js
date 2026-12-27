import 'dotenv/config';
import { createServer } from 'node:http';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectDatabase } from './config/database.js';
import { connectRedis, closeRedis } from './config/redis.js';
import { createApp } from './app.js';
import User from './models/User.js';
import Match from './models/Match.js';
import Ball from './models/Ball.js';
import Prediction from './models/Prediction.js';
import ChatMessage from './models/ChatMessage.js';
import PushSubscription from './models/PushSubscription.js';
import { ensureDemoMatch } from './services/matchService.js';
import { startSimulator } from './simulator/simulator.js';
import { attachWebSocket } from './websocket/wsServer.js';
import { initializeEventBus } from './websocket/eventBus.js';

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== 'admin') console.warn('Configured admin email belongs to a non-admin account; no role was changed.');
    return;
  }
  const rounds = Math.min(14, Math.max(10, Number(process.env.BCRYPT_SALT_ROUNDS) || 12));
  try {
    await User.create({
      name: process.env.ADMIN_NAME || 'Krikbuzz Admin',
      email,
      passwordHash: await bcrypt.hash(password, rounds),
      role: 'admin'
    });
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const concurrentAdmin = await User.findOne({ email });
    if (concurrentAdmin?.role !== 'admin') throw error;
  }
  console.info('Configured admin account created.');
}

async function start() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('Set JWT_SECRET to a random value of at least 32 characters in server/.env');
  }
  await connectDatabase();
  await Promise.all([
    User.init(), Match.init(), Ball.init(), Prediction.init(), ChatMessage.init(), PushSubscription.init()
  ]);
  await Promise.all([seedAdmin(), ensureDemoMatch()]);
  if (process.env.REDIS_URL) {
    await connectRedis();
    await initializeEventBus();
    console.info('Redis pub/sub is connected.');
  }

  const app = createApp();
  const server = createServer(app);
  const webSocketServer = attachWebSocket(server);
  const stopSimulator = await startSimulator();
  const port = Number(process.env.PORT) || 5000;
  const host = process.env.HOST || '0.0.0.0';
  server.listen(port, host, () => console.info(`Krikbuzz API listening at http://${host}:${port}`));

  const shutdown = async (signal) => {
    console.info(`${signal} received; shutting down.`);
    stopSimulator();
    webSocketServer.close();
    server.close(async () => {
      await Promise.all([mongoose.disconnect(), closeRedis()]);
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error) => {
  console.error('Server startup failed:', error);
  process.exitCode = 1;
});
