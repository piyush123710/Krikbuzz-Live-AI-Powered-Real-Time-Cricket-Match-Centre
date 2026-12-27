export function formatOvers(legalBalls) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function calculateRunRate(runs, legalBalls) {
  return legalBalls === 0 ? '0.00' : (runs * 6 / legalBalls).toFixed(2);
}

export function bucketForRuns(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function calculatePredictionPoints(predicted, actual) {
  if (predicted === actual) return 10;
  const buckets = ['0-5', '6-10', '11+'];
  return Math.abs(buckets.indexOf(predicted) - buckets.indexOf(actual)) === 1 ? 3 : 0;
}
