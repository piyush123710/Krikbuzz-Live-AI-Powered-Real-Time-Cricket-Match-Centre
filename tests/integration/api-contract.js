import assert from 'node:assert/strict';
import WebSocket from 'ws';

const apiUrl = process.env.API_URL || 'http://localhost:5000/api';
const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = process.env.ADMIN_PASSWORD;
if (!adminEmail || !adminPassword) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD for API contract tests');

async function request(path, { method = 'GET', token, body } = {}) {
  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  return { status: response.status, body: await response.json() };
}

async function createFan(name, email) {
  const result = await request('/auth/signup', {
    method: 'POST',
    body: { name, email, password: 'ContractTestPassword!26' }
  });
  assert.equal(result.status, 201);
  assert.equal(result.body.user.role, 'fan');
  assert.ok(result.body.token);
  return result.body;
}

async function simulate(matchId, token) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const result = await request(`/matches/${matchId}/simulate`, { method: 'POST', token, body: {} });
    if (result.status === 200) return result.body;
    assert.equal(result.status, 409, JSON.stringify(result.body));
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('Simulator lock did not clear');
}

async function verifyReplay(matchId, since) {
  const websocketUrl = `${new URL(apiUrl).origin.replace(/^http/, 'ws')}/ws?matchId=${matchId}&since=${since}`;
  const events = await new Promise((resolve, reject) => {
    const socket = new WebSocket(websocketUrl);
    const received = [];
    const timeout = setTimeout(() => {
      socket.close();
      reject(new Error('WebSocket replay timed out'));
    }, 5000);
    socket.on('message', (raw) => {
      const event = JSON.parse(raw.toString());
      received.push(event);
      if (event.type === 'replay_complete') {
        clearTimeout(timeout);
        socket.close();
        resolve(received);
      }
    });
    socket.once('error', reject);
  });
  const balls = events.filter((event) => event.type === 'ball');
  const seqs = balls.map((ball) => ball.seq);
  assert.deepEqual(seqs, [...seqs].sort((a, b) => a - b));
  assert.equal(new Set(seqs).size, seqs.length);
  assert.ok(seqs.every((seq) => seq > since));
  assert.equal(events.at(-1)?.type, 'replay_complete');
}

const health = await request('/health');
assert.deepEqual(health, { status: 200, body: { status: 'ok' } });
const matchResult = await request('/matches');
assert.equal(matchResult.status, 200);
const match = matchResult.body.find((item) => item.id === (process.env.DEMO_MATCH_ID || 'demo'));
assert.ok(match);

const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const fan = await createFan('Contract Fan', `contract-${suffix}@example.test`);
const duplicateSignup = await request('/auth/signup', {
  method: 'POST',
  body: { name: 'Duplicate', email: `contract-${suffix}@example.test`, password: 'ContractTestPassword!26' }
});
assert.equal(duplicateSignup.status, 409);
const login = await request('/auth/login', {
  method: 'POST',
  body: { email: `contract-${suffix}@example.test`, password: 'ContractTestPassword!26' }
});
assert.equal(login.status, 200);
assert.equal(login.body.user._id, fan.user._id);

const fanForbidden = await request(`/matches/${match.id}/simulate`, {
  method: 'POST',
  token: fan.token,
  body: {}
});
assert.equal(fanForbidden.status, 403);
const invalidToken = await request(`/matches/${match.id}/chat`, {
  method: 'POST',
  token: 'invalid',
  body: { text: 'hello' }
});
assert.equal(invalidToken.status, 401);

const admin = await request('/auth/login', {
  method: 'POST',
  body: { email: adminEmail, password: adminPassword }
});
assert.equal(admin.status, 200);
assert.equal(admin.body.user.role, 'admin');

const chatStatuses = [];
for (let index = 0; index < 6; index += 1) {
  const result = await request(`/matches/${match.id}/chat`, {
    method: 'POST',
    token: fan.token,
    body: { text: `Contract test message ${index}` }
  });
  chatStatuses.push(result.status);
}
assert.deepEqual(chatStatuses, [201, 201, 201, 201, 201, 429]);
const otherFan = await createFan('Moderation Fan', `moderation-${suffix}@example.test`);
const abuse = await request(`/matches/${match.id}/chat`, {
  method: 'POST',
  token: otherFan.token,
  body: { text: 'You are an asshole' }
});
assert.equal(abuse.status, 422);

const unsupported = await request(`/matches/${match.id}/ask`, {
  method: 'POST',
  token: fan.token,
  body: { question: 'What was the weather in 1997?' }
});
assert.equal(unsupported.status, 200);
assert.match(unsupported.body.answer, /only answer from match data/i);

let prediction;
let predictionOver;
let predictionInnings;
for (let attempt = 0; attempt < 60; attempt += 1) {
  const [current] = (await request('/matches')).body;
  const over = Math.floor(current.legalBalls / 6);
  const result = await request(`/matches/${match.id}/predictions`, {
    method: 'POST',
    token: fan.token,
    body: { innings: current.innings, over, bucket: '6-10' }
  });
  if (result.status === 201) {
    prediction = result.body;
    predictionOver = over;
    predictionInnings = current.innings;
    break;
  }
  assert.equal(result.status, 409);
  await simulate(match.id, admin.body.token);
}
assert.ok(prediction, 'Prediction must be accepted before the over starts');
const duplicatePrediction = await request(`/matches/${match.id}/predictions`, {
  method: 'POST',
  token: fan.token,
  body: { innings: predictionInnings, over: predictionOver, bucket: '6-10' }
});
assert.equal(duplicatePrediction.status, 409);
assert.match(duplicatePrediction.body.error, /already predicted/i);

const currentMatch = (await request('/matches')).body[0];
const firstDelivery = await simulate(match.id, admin.body.token);
assert.ok(firstDelivery.ball?.seq > currentMatch.lastSeq);
const lockedPrediction = await request(`/matches/${match.id}/predictions`, {
  method: 'POST',
  token: fan.token,
  body: { innings: predictionInnings, over: predictionOver, bucket: '0-5' }
});
assert.equal(lockedPrediction.status, 409);

let leaderboardRow;
for (let attempt = 0; attempt < 20; attempt += 1) {
  const [current] = (await request('/matches')).body;
  const leaderboard = await request(`/matches/${current.id}/leaderboard`);
  leaderboardRow = leaderboard.body.leaderboard.find((row) => row._id === fan.user._id);
  if (leaderboardRow) break;
  await simulate(match.id, admin.body.token);
}
assert.ok(leaderboardRow, 'Prediction should be scored after the over ends');
assert.ok([0, 3, 10].includes(leaderboardRow.points));

const ballsResult = await request(`/matches/${match.id}/balls?since=0`);
const seqs = ballsResult.body.balls.map((ball) => ball.seq);
assert.deepEqual(seqs, [...seqs].sort((a, b) => a - b));
await verifyReplay(match.id, Math.max(0, seqs.at(-1) - 3));

console.info('PASS: health, auth/roles, predictions, chat/moderation, grounded ask, sequence replay.');
