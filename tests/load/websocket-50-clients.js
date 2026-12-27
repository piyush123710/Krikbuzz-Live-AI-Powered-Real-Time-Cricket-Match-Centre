import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import WebSocket from 'ws';

const apiUrl = process.env.API_URL || 'http://localhost:5000/api';
const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = process.env.ADMIN_PASSWORD;
const clientCount = Number(process.env.WS_CLIENTS) || 50;
const deliveryCount = Number(process.env.WS_DELIVERIES) || 5;

if (!adminEmail || !adminPassword) {
  throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in the shell before running the live fan-out test');
}

async function jsonRequest(path, options = {}) {
  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`${options.method || 'GET'} ${path}: ${response.status} ${body.error || ''}`);
  return body;
}

const session = await jsonRequest('/auth/login', {
  method: 'POST',
  body: JSON.stringify({ email: adminEmail, password: adminPassword })
});
const [match] = await jsonRequest('/matches');
const wsOrigin = new URL(apiUrl).origin.replace(/^http/, 'ws');
const clients = [];

function connectClient(since) {
  return new Promise((resolve, reject) => {
    const client = {
      received: new Map(),
      socket: new WebSocket(`${wsOrigin}/ws?matchId=${encodeURIComponent(match.id)}&since=${since}`)
    };
    const timeout = setTimeout(() => reject(new Error('WebSocket replay did not complete within 5 seconds')), 5000);
    client.socket.on('message', (raw) => {
      const event = JSON.parse(raw.toString());
      if (event.type === 'ball') {
        const arrivals = client.received.get(event.seq) || [];
        arrivals.push(performance.now());
        client.received.set(event.seq, arrivals);
      }
      if (event.type === 'replay_complete') {
        clearTimeout(timeout);
        resolve(client);
      }
    });
    client.socket.once('error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    client.socket.on('error', () => {});
  });
}

try {
  const matchState = match.lastSeq ?? 0;
  clients.push(...await Promise.all(Array.from({ length: clientCount }, () => connectClient(matchState))));

  const tested = [];
  for (let delivery = 0; delivery < deliveryCount; delivery += 1) {
    const startedAt = performance.now();
    let result;
    let lastError;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      try {
        result = await jsonRequest(`/matches/${match.id}/simulate`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.token}` },
          body: '{}'
        });
        break;
      } catch (error) {
        lastError = error;
        if (!error.message.includes('409')) throw error;
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
    }
    if (!result) throw lastError || new Error('Simulator remained locked');
    if (!result.ball) throw new Error('Demo match is between cycles; retry after the match restarts');
    tested.push({ seq: result.ball.seq, startedAt });
  }

  const deadline = performance.now() + 3000;
  while (performance.now() < deadline) {
    if (tested.every(({ seq }) => clients.every((client) => client.received.has(seq)))) break;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }

  for (const { seq, startedAt } of tested) {
    const arrivals = clients.map((client) => client.received.get(seq) || []);
    assert.ok(arrivals.every((times) => times.length === 1), `seq ${seq} must arrive exactly once at all ${clientCount} clients`);
    const slowestMs = Math.max(...arrivals.map((times) => times[0] - startedAt));
    assert.ok(slowestMs < 1000, `seq ${seq} took ${slowestMs.toFixed(1)}ms at the slowest client`);
    console.info(`seq ${seq}: ${clientCount}/${clientCount} clients, no duplicates, ${slowestMs.toFixed(1)}ms`);
  }

  const expectedSequences = [];
  for (let seq = tested[0].seq; seq <= tested[tested.length - 1].seq; seq += 1) expectedSequences.push(seq);
  for (let index = 0; index < clients.length; index += 1) {
    const clientSequences = [...clients[index].received.keys()];
    for (const seq of expectedSequences) {
      assert.ok(clientSequences.includes(seq), `client ${index + 1} missed seq ${seq}`);
    }
    for (let offset = 1; offset < clientSequences.length; offset += 1) {
      assert.ok(clientSequences[offset] > clientSequences[offset - 1], `client ${index + 1} received out-of-order sequence`);
    }
  }
  console.info(`PASS: ${clientCount} sockets verified across ${tested.length} deliveries.`);
} finally {
  for (const client of clients) client.socket.close();
}
