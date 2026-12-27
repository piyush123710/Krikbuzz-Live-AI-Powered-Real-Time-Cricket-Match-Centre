const WS_URL = import.meta.env.VITE_WS_URL || window.location.origin.replace(/^http/, 'ws');
const WS_PATH = import.meta.env.VITE_WS_PATH || '/ws';

export function connectToMatch(matchId, getLastSeq, onEvent, onStatus) {
  let socket;
  let retryTimer;
  let retryDelay = Number(import.meta.env.VITE_WS_RECONNECT_DELAY_MS) || 1000;
  let closed = false;

  const connect = () => {
    if (closed) return;
    onStatus('connecting');
    const query = new URLSearchParams({ matchId, since: String(getLastSeq()) });
    socket = new WebSocket(`${WS_URL}${WS_PATH}?${query}`);
    socket.onopen = () => {
      retryDelay = Number(import.meta.env.VITE_WS_RECONNECT_DELAY_MS) || 1000;
      onStatus('live');
    };
    socket.onmessage = (message) => {
      try {
        onEvent(JSON.parse(message.data));
      } catch (error) {
        console.error('Could not parse live match event:', error);
      }
    };
    socket.onerror = () => onStatus('reconnecting');
    socket.onclose = () => {
      if (closed) return;
      onStatus('reconnecting');
      retryTimer = window.setTimeout(connect, retryDelay);
      retryDelay = Math.min(retryDelay * 2, Number(import.meta.env.VITE_WS_MAX_RECONNECT_DELAY_MS) || 30000);
    };
  };
  connect();
  return () => {
    closed = true;
    window.clearTimeout(retryTimer);
    socket?.close(1000, 'Client disconnected');
  };
}
