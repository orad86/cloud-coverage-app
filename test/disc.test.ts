import { describe, expect, it } from 'vitest';
import { wedgePath } from '../web/src/disc.ts';

describe('wedgePath', () => {
  it('is empty for clear sky', () => {
    expect(wedgePath(0)).toBe('');
  });

  it('draws a quarter wedge ending at 3 o\'clock', () => {
    expect(wedgePath(25)).toBe('M16 16L16 2A14 14 0 0 1 30.00 16.00Z');
  });

  it('takes the long way round past half', () => {
    expect(wedgePath(75)).toContain('A14 14 0 1 1 2.00 16.00');
  });

  it('draws a full circle for overcast', () => {
    expect(wedgePath(100)).toBe('M16 2A14 14 0 1 1 16 30A14 14 0 1 1 16 2Z');
  });
});
