import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bucketForRuns,
  calculatePredictionPoints,
  calculateRunRate,
  formatOvers
} from '../../src/utils/scoring.js';

test('overs are formatted from legal deliveries only', () => {
  assert.equal(formatOvers(0), '0.0');
  assert.equal(formatOvers(17), '2.5');
  assert.equal(formatOvers(120), '20.0');
});

test('run rate uses legal balls and is safe before the first delivery', () => {
  assert.equal(calculateRunRate(0, 0), '0.00');
  assert.equal(calculateRunRate(15, 10), '9.00');
});

test('prediction buckets and points follow the published scoring rules', () => {
  assert.equal(bucketForRuns(5), '0-5');
  assert.equal(bucketForRuns(6), '6-10');
  assert.equal(bucketForRuns(11), '11+');
  assert.equal(calculatePredictionPoints('6-10', '6-10'), 10);
  assert.equal(calculatePredictionPoints('0-5', '6-10'), 3);
  assert.equal(calculatePredictionPoints('0-5', '11+'), 0);
});
