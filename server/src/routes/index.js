import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate, requireRole } from '../middleware/authMiddleware.js';
import { login, signup } from '../services/authService.js';
import { chatHistory, postChat } from '../services/chatService.js';
import { ensureDemoMatch, listMatches, readBalls } from '../services/matchService.js';
import { createPrediction, leaderboard } from '../services/predictionService.js';
import { answerMatchQuestion } from '../ai/askMatchService.js';
import { simulateOneBall, withSimulatorLock } from '../simulator/simulator.js';
import { publishMatchEvent } from '../websocket/eventBus.js';
import PushSubscription from '../models/PushSubscription.js';
import Match from '../models/Match.js';
import ApiError from '../utils/ApiError.js';
import webpush from 'web-push';

const router = Router();
const authLimiter = rateLimit({
  windowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT_MAX) || 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts; try again later' }
});

const asyncRoute = (handler) => (request, response, next) => {
  Promise.resolve(handler(request, response, next)).catch(next);
};

router.post('/auth/signup', authLimiter, asyncRoute(async (request, response) => {
  response.status(201).json(await signup(request.body || {}));
}));

router.post('/auth/login', authLimiter, asyncRoute(async (request, response) => {
  response.json(await login(request.body || {}));
}));

router.get('/matches', asyncRoute(async (_request, response) => {
  response.json(await listMatches());
}));

router.get('/matches/:id/balls', asyncRoute(async (request, response) => {
  const since = request.query.since === undefined ? 0 : request.query.since;
  response.json({ balls: await readBalls(request.params.id, since) });
}));

router.post('/matches/:id/predictions', authenticate, asyncRoute(async (request, response) => {
  response.status(201).json(await createPrediction(request.params.id, request.user, request.body));
}));

router.get('/matches/:id/leaderboard', asyncRoute(async (request, response) => {
  response.json({ leaderboard: await leaderboard(request.params.id) });
}));

router.get('/matches/:id/chat', asyncRoute(async (request, response) => {
  const match = await Match.exists({ matchId: request.params.id });
  if (!match) throw new ApiError(404, 'Match not found');
  response.json({ messages: await chatHistory(request.params.id) });
}));

router.post('/matches/:id/chat', authenticate, asyncRoute(async (request, response) => {
  const match = await Match.exists({ matchId: request.params.id });
  if (!match) throw new ApiError(404, 'Match not found');
  const message = await postChat(request.params.id, request.user, request.body?.text);
  const event = {
    type: 'chat',
    matchId: request.params.id,
    message: {
      _id: message._id.toString(),
      userId: message.userId.toString(),
      userName: message.userName,
      text: message.text,
      createdAt: message.createdAt
    }
  };
  await publishMatchEvent(event).catch((error) => console.error('Chat broadcast failed:', error));
  response.status(201).json(event.message);
}));

router.post('/matches/:id/ask', authenticate, asyncRoute(async (request, response) => {
  response.json(await answerMatchQuestion(request.params.id, request.body?.question));
}));

router.post('/matches/:id/simulate', authenticate, requireRole('admin'), asyncRoute(async (request, response) => {
  if (request.params.id !== (process.env.DEMO_MATCH_ID || 'demo')) throw new ApiError(404, 'Match not found');
  let ball;
  const acquired = await withSimulatorLock(async () => {
    ball = await simulateOneBall();
  });
  if (!acquired) throw new ApiError(409, 'The simulator is already processing a delivery');
  response.json({ ball });
}));

router.post('/notifications/subscribe', authenticate, asyncRoute(async (request, response) => {
  const subscription = request.body?.subscription;
  if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
    throw new ApiError(400, 'A valid push subscription is required');
  }
  await PushSubscription.findOneAndUpdate(
    { userId: request.user._id, 'subscription.endpoint': subscription.endpoint },
    { $set: { userId: request.user._id, subscription } },
    { upsert: true, returnDocument: 'after' }
  );
  const enabled = process.env.PUSH_NOTIFICATIONS_ENABLED === 'true' &&
    process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY;
  if (enabled) {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || 'mailto:admin@example.com',
      process.env.VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );
  }
  response.status(201).json({ subscribed: true, notificationsEnabled: Boolean(enabled) });
}));

export default router;
