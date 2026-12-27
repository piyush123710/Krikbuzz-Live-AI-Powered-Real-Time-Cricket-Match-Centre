import { getRedis, getSubscriber } from '../config/redis.js';

const CHANNEL = process.env.REDIS_CHANNEL_PREFIX
  ? `${process.env.REDIS_CHANNEL_PREFIX}:events`
  : 'krikbuzz:events';
const localListeners = new Set();
let subscribed = false;

export function onMatchEvent(listener) {
  localListeners.add(listener);
  return () => localListeners.delete(listener);
}

export function broadcastLocal(event) {
  for (const listener of localListeners) listener(event);
}

export async function initializeEventBus() {
  const publisher = getRedis();
  if (!publisher) return false;
  if (publisher.status !== 'ready') await publisher.connect();
  if (!subscribed) {
    const subscriber = await getSubscriber();
    await subscriber.subscribe(CHANNEL);
    subscriber.on('message', (channel, payload) => {
      if (channel !== CHANNEL) return;
      try {
        broadcastLocal(JSON.parse(payload));
      } catch (error) {
        console.error('Discarded invalid Redis event:', error.message);
      }
    });
    subscribed = true;
  }
  return true;
}

export async function publishMatchEvent(event) {
  const publisher = getRedis();
  if (publisher?.status === 'ready' && subscribed) {
    try {
      await publisher.publish(CHANNEL, JSON.stringify(event));
      return;
    } catch (error) {
      console.error('Redis event publish failed; broadcasting locally:', error.message);
    }
    broadcastLocal(event);
  } else {
    broadcastLocal(event);
  }
}
