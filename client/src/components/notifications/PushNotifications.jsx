import { useState } from 'react';
import { useSelector } from 'react-redux';
import { api } from '../../services/api.js';

function decodeApplicationServerKey(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

export default function PushNotifications() {
  const user = useSelector((state) => state.auth.user);
  const [status, setStatus] = useState('');
  const publicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  const supported = Boolean(user && publicKey && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
  if (import.meta.env.VITE_ENABLE_PUSH_NOTIFICATIONS !== 'true') return null;

  async function subscribe() {
    if (!supported) {
      setStatus('Push notifications need a supported browser and VAPID public key.');
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setStatus('Notifications were not enabled. You can change this in browser settings.');
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeApplicationServerKey(publicKey)
      });
      const result = await api.subscribePush(subscription.toJSON());
      setStatus(result.notificationsEnabled ? 'Wicket alerts are on.' : 'Subscribed; the server still needs push keys enabled.');
    } catch (error) {
      setStatus(error.message);
    }
  }

  return (
    <div className="push-control">
      <button type="button" className="push-button" onClick={subscribe} disabled={!user}>♢ Get wicket alerts</button>
      {status && <span className="push-status" role="status">{status}</span>}
    </div>
  );
}
