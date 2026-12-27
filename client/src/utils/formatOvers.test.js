import { describe, expect, it } from 'vitest';
import { formatOvers } from './formatOvers.js';

describe('formatOvers', () => {
  it('formats legal balls without counting wides or no-balls as balls', () => {
    expect(formatOvers(0)).toBe('0.0');
    expect(formatOvers(5)).toBe('0.5');
    expect(formatOvers(6)).toBe('1.0');
    expect(formatOvers(101)).toBe('16.5');
  });

  it('rejects invalid ball counts instead of displaying a misleading score', () => {
    expect(() => formatOvers(-1)).toThrow(RangeError);
    expect(() => formatOvers(1.5)).toThrow(RangeError);
  });
});
