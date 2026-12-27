import test from 'node:test';
import assert from 'node:assert/strict';
import { generateDelivery } from '../../src/simulator/ballGenerator.js';

const match = {
  matchId: 'demo',
  cycleId: 1,
  innings: 1,
  legalBalls: 5,
  striker: 'Batter',
  score: 10
};

test('a wide does not consume a legal delivery or a batter ball', () => {
  const originalRandom = Math.random;
  Math.random = () => 0.82;
  try {
    const ball = generateDelivery(match);
    assert.equal(ball.extras, 'wide');
    assert.equal(ball.runs, 1);
    assert.equal(ball.legal, false);
    assert.equal(ball.batterBallFaced, false);
    assert.equal(ball.over, 0);
    assert.equal(ball.ball, 6);
  } finally {
    Math.random = originalRandom;
  }
});

test('a no-ball is not legal but is counted as a batter ball faced', () => {
  const originalRandom = Math.random;
  Math.random = () => 0.86;
  try {
    const ball = generateDelivery(match);
    assert.equal(ball.extras, 'no-ball');
    assert.equal(ball.runs, 1);
    assert.equal(ball.legal, false);
    assert.equal(ball.batterBallFaced, true);
  } finally {
    Math.random = originalRandom;
  }
});
