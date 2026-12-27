import webpush from 'web-push';
import PushSubscription from '../models/PushSubscription.js';

let vapidConfigured = false;

export async function sendWicketNotifications(ball) {
  if (process.env.PUSH_NOTIFICATIONS_ENABLED !== 'true' ||
      !process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) return;
  if (!vapidConfigured) {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || 'mailto:admin@example.com',
      process.env.VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );
    vapidConfigured = true;
  }
  const subscriptions = await PushSubscription.find().lean();
  const payload = JSON.stringify({
    title: 'WICKET · Krikbuzz Live',
    body: `${ball.batsman} is out. Follow the live match.`,
    tag: `krikbuzz-wicket-${ball.matchId}`,
    url: '/'
  });
  await Promise.all(subscriptions.map(async (record) => {
    try {
      await webpush.sendNotification(record.subscription, payload, { TTL: 60 });
    } catch (error) {
      if (error.statusCode === 404 || error.statusCode === 410) {
        await PushSubscription.deleteOne({ _id: record._id });
      } else {
        console.warn('Push notification delivery failed:', error.message);
      }
    }
  }));
}
