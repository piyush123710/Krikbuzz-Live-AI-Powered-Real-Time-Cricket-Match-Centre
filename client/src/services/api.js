const API_URL = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = import.meta.env.VITE_TOKEN_STORAGE_KEY || 'krikbuzz_token';

export async function request(path, { method = 'GET', body, signal } = {}) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), Number(import.meta.env.VITE_API_TIMEOUT_MS) || 15000);
  if (signal) signal.addEventListener('abort', () => controller.abort(), { once: true });
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const response = await fetch(`${API_URL}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || `Request failed (${response.status})`);
      error.status = response.status;
      throw error;
    }
    return data;
  } finally {
    window.clearTimeout(timeout);
  }
}

export const api = {
  health: () => request('/health'),
  matches: () => request('/matches'),
  balls: (id, since = 0) => request(`/matches/${encodeURIComponent(id)}/balls?since=${since}`),
  signup: (credentials) => request('/auth/signup', { method: 'POST', body: credentials }),
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials }),
  prediction: (id, data) => request(`/matches/${encodeURIComponent(id)}/predictions`, { method: 'POST', body: data }),
  leaderboard: (id) => request(`/matches/${encodeURIComponent(id)}/leaderboard`),
  chat: (id) => request(`/matches/${encodeURIComponent(id)}/chat`),
  sendChat: (id, text) => request(`/matches/${encodeURIComponent(id)}/chat`, { method: 'POST', body: { text } }),
  ask: (id, question) => request(`/matches/${encodeURIComponent(id)}/ask`, { method: 'POST', body: { question } }),
  simulate: (id) => request(`/matches/${encodeURIComponent(id)}/simulate`, { method: 'POST', body: {} }),
  subscribePush: (subscription) => request('/notifications/subscribe', { method: 'POST', body: { subscription } })
};
