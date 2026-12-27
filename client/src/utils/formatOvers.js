export function formatOvers(legalBalls) {
  if (!Number.isSafeInteger(legalBalls) || legalBalls < 0) {
    throw new RangeError('legalBalls must be a non-negative integer');
  }
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}
