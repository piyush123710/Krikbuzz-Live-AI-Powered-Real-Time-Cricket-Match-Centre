import { randomUUID } from 'node:crypto';
import ChatMessage from '../models/ChatMessage.js';
import { getRedis } from '../config/redis.js';
import { moderateMessage } from '../ai/moderationService.js';
import ApiError from '../utils/ApiError.js';

const localWindows = new Map();

export async function enforceChatRateLimit(matchId, userId) {
  const max = Math.max(1, Number(process.env.CHAT_RATE_LIMIT_MAX) || 5);
  const windowMs = Math.max(1000, Number(process.env.CHAT_RATE_LIMIT_WINDOW_MS) || 10000);
  const now = Date.now();
  const redis = getRedis();
  if (redis?.status === 'ready') {
    const key = `krikbuzz:chat-limit:${matchId}:${userId}`;
    const script = `
      redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[1])
      local count = redis.call('ZCARD', KEYS[1])
      if count >= tonumber(ARGV[2]) then return 0 end
      redis.call('ZADD', KEYS[1], ARGV[3], ARGV[4])
      redis.call('PEXPIRE', KEYS[1], ARGV[5])
      return 1
    `;
    const allowed = await redis.eval(script, 1, key, now - windowMs, max, now, `${now}:${randomUUID()}`, windowMs);
    if (allowed === 0) throw new ApiError(429, 'Chat rate limit exceeded; try again shortly');
    return;
  }
  const key = `${matchId}:${userId}`;
  const recent = (localWindows.get(key) || []).filter((time) => time > now - windowMs);
  if (recent.length >= max) throw new ApiError(429, 'Chat rate limit exceeded; try again shortly');
  recent.push(now);
  localWindows.set(key, recent);
}

export async function postChat(matchId, user, rawText) {
  if (typeof rawText !== 'string') throw new ApiError(400, 'text is required');
  const text = rawText.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  const maxLength = Math.min(500, Number(process.env.CHAT_MAX_MESSAGE_LENGTH) || 500);
  if (!text || text.length > maxLength) throw new ApiError(400, `Message must be between 1 and ${maxLength} characters`);
  await enforceChatRateLimit(matchId, user._id.toString());
  if (!(await moderateMessage(text))) {
    throw new ApiError(422, 'This message was blocked by chat moderation');
  }
  return ChatMessage.create({
    matchId,
    userId: user._id,
    userName: user.name,
    text
  });
}

export async function chatHistory(matchId) {
  return ChatMessage.find({ matchId }).sort({ createdAt: -1 }).limit(50).lean().then((items) => items.reverse());
}
