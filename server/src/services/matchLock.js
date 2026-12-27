import { randomUUID } from 'node:crypto';
import { getRedis } from '../config/redis.js';

const localLocks = new Set();

export async function withMatchLock(matchId, work) {
  const redis = getRedis();
  const key = `krikbuzz:match-lock:${matchId}`;
  const owner = randomUUID();
  if (redis?.status === 'ready') {
    const acquired = await redis.set(key, owner, 'PX', 30000, 'NX');
    if (acquired !== 'OK') return false;
    try {
      await work();
      return true;
    } finally {
      await redis.eval(
        "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end",
        1,
        key,
        owner
      );
    }
  }
  if (localLocks.has(matchId)) return false;
  localLocks.add(matchId);
  try {
    await work();
    return true;
  } finally {
    localLocks.delete(matchId);
  }
}
