import Redis from 'ioredis';

let client;
let subscriber;

export function getRedis() {
  if (!process.env.REDIS_URL) return null;
  if (!client) {
    client = new Redis(process.env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: null,
      retryStrategy: (attempt) => attempt >= 5 ? null : Math.min(attempt * 250, 3000)
    });
    client.on('error', (error) => console.error('Redis error:', error.message));
  }
  return client;
}

export async function connectRedis() {
  const connection = getRedis();
  if (connection && connection.status === 'wait') await connection.connect();
  return connection;
}

export async function getSubscriber() {
  if (!process.env.REDIS_URL) return null;
  if (!subscriber) {
    subscriber = new Redis(process.env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: null,
      retryStrategy: (attempt) => attempt >= 5 ? null : Math.min(attempt * 250, 3000)
    });
    subscriber.on('error', (error) => console.error('Redis subscriber error:', error.message));
    await subscriber.connect();
  }
  return subscriber;
}

export async function closeRedis() {
  await Promise.all([client?.quit(), subscriber?.quit()].filter(Boolean));
}
