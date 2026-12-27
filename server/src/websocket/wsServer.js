import { WebSocketServer } from 'ws';
import { readBalls } from '../services/matchService.js';
import Match from '../models/Match.js';
import { onMatchEvent } from './eventBus.js';

const rooms = new Map();
const maxConnections = Math.max(1, Number(process.env.WS_MAX_CONNECTIONS) || 10000);
let connectionCount = 0;

function send(client, event) {
  if (client.socket.readyState === client.socket.OPEN) {
    client.socket.send(JSON.stringify(event));
  }
}

async function replay(client) {
  const missed = await readBalls(client.matchId, client.lastSeq);
  for (const ball of missed) {
    send(client, { ...ball, type: 'ball' });
    client.lastSeq = Math.max(client.lastSeq, ball.seq);
  }
  while (client.pending.length) {
    const pending = client.pending.splice(0);
    const balls = pending.filter((event) => event.type === 'ball').sort((a, b) => a.seq - b.seq);
    const otherEvents = pending.filter((event) => event.type !== 'ball');
    for (const event of balls) await sendLiveNow(client, event);
    for (const event of otherEvents) send(client, event);
  }
  send(client, { type: 'replay_complete', matchId: client.matchId, lastSeq: client.lastSeq });
  client.replaying = false;
}

async function sendLive(client, event) {
  if (client.replaying) {
    client.pending.push(event);
    return;
  }
  await sendLiveNow(client, event);
}

async function sendLiveNow(client, event) {
  if (event.type === 'ball') {
    if (!Number.isSafeInteger(event.seq) || event.seq <= client.lastSeq) return;
    if (event.seq > client.lastSeq + 1) {
      const gaps = await readBalls(client.matchId, client.lastSeq);
      for (const ball of gaps) {
        if (ball.seq > event.seq) break;
        send(client, { ...ball, type: 'ball' });
        client.lastSeq = Math.max(client.lastSeq, ball.seq);
      }
    }
    if (event.seq <= client.lastSeq) return;
    send(client, event);
    client.lastSeq = event.seq;
    return;
  }
  send(client, event);
}

export function attachWebSocket(server) {
  const path = process.env.WS_PATH || '/ws';
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: Number(process.env.WS_MAX_PAYLOAD_BYTES) || 65536,
    perMessageDeflate: false
  });

  server.on('upgrade', (request, socket, head) => {
    let url;
    try {
      url = new URL(request.url, 'http://localhost');
    } catch {
      socket.destroy();
      return;
    }
    if (url.pathname !== path || connectionCount >= maxConnections) {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }
    const origin = request.headers.origin;
    if (origin && origin !== (process.env.CLIENT_URL || 'http://localhost:5173')) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (webSocket) => wss.emit('connection', webSocket, url));
  });

  wss.on('connection', async (socket, url) => {
    connectionCount += 1;
    const matchId = url.searchParams.get('matchId') || process.env.DEMO_MATCH_ID || 'demo';
    const since = Number(url.searchParams.get('since') || 0);
    if (!Number.isSafeInteger(since) || since < 0) {
      socket.close(1008, 'since must be a non-negative integer');
      connectionCount -= 1;
      return;
    }
    const matchExists = await Match.exists({ matchId });
    if (!matchExists) {
      socket.close(1008, 'Unknown match');
      connectionCount -= 1;
      return;
    }
    const client = { socket, matchId, lastSeq: since, replaying: true, pending: [] };
    if (!rooms.has(matchId)) rooms.set(matchId, new Set());
    rooms.get(matchId).add(client);
    socket.on('close', () => {
      connectionCount -= 1;
      rooms.get(matchId)?.delete(client);
    });
    socket.on('error', (error) => console.warn('WebSocket client error:', error.message));
    socket.on('pong', () => { client.alive = true; });
    try {
      await replay(client);
    } catch (error) {
      console.error('WebSocket replay failed:', error);
      socket.close(1011, 'Replay failed');
    }
  });

  onMatchEvent((event) => {
    if (!event.matchId) return;
    const room = rooms.get(event.matchId);
    if (!room) return;
    for (const client of room) {
      client.delivery = (client.delivery || Promise.resolve())
        .then(() => sendLive(client, event))
        .catch((error) => {
          console.error('WebSocket event delivery failed:', error);
          client.socket.close(1011, 'Event delivery failed');
        });
    }
  });

  const heartbeatMs = Math.max(5000, Number(process.env.WS_HEARTBEAT_INTERVAL_MS) || 30000);
  const heartbeat = setInterval(() => {
    for (const client of wss.clients) {
      if (client.readyState !== client.OPEN) continue;
      if (client.alive === false) {
        client.terminate();
        continue;
      }
      client.alive = false;
      client.ping();
    }
  }, heartbeatMs);
  heartbeat.unref();
  wss.on('close', () => clearInterval(heartbeat));
  return wss;
}
