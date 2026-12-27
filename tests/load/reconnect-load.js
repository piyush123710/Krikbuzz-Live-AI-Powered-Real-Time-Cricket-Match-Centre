import assert from 'node:assert/strict';
import WebSocket from 'ws';

const apiUrl = process.env.API_URL || 'http://localhost:5000/api';
const matchId = process.env.DEMO_MATCH_ID || 'demo';

const response = await fetch(`${apiUrl}/matches`);
if (!response.ok) throw new Error(`Could not fetch match state (${response.status})`);
const [match] = await response.json();
const since = Math.max(0, match.lastSeq - 3);
const wsUrl = `${new URL(apiUrl).origin.replace(/^http/, 'ws')}/ws?matchId=${matchId}&since=${since}`;

const events = await new Promise((resolve, reject) => {
  const socket = new WebSocket(wsUrl);
  const received = [];
  const timer = setTimeout(() => {
    socket.close();
    reject(new Error('Replay did not finish within 5 seconds'));
  }, 5000);
  socket.on('message', (raw) => {
    const event = JSON.parse(raw.toString());
    received.push(event);
    if (event.type === 'replay_complete') {
      clearTimeout(timer);
      socket.close();
      resolve(received);
    }
  });
  socket.once('error', reject);
});

const replayed = events.filter((event) => event.type === 'ball');
const sequences = replayed.map((ball) => ball.seq);
assert.deepEqual(sequences, [...sequences].sort((a, b) => a - b), 'replay must be ordered');
assert.equal(new Set(sequences).size, sequences.length, 'replay must not contain duplicates');
assert.ok(sequences.every((seq) => seq > since), 'replay must only include balls after since');
assert.equal(events.at(-1)?.type, 'replay_complete', 'replay_complete must follow all replay deliveries');
console.info(`PASS: replayed ${sequences.length} balls after seq ${since} in order.`);
