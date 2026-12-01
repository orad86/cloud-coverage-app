import { describe, expect, it } from 'vitest';
import { findNowIndex, localHour, wallClock } from '../lib/time.ts';

const JERUSALEM = 'Asia/Jerusalem';

describe('localHour', () => {
  it('uses the winter offset', () => {
    expect(localHour(new Date('2026-12-01T17:30:00Z'), JERUSALEM)).toBe('2026-12-01T19:00');
  });

  it('uses the summer offset', () => {
    expect(localHour(new Date('2026-07-01T17:30:00Z'), JERUSALEM)).toBe('2026-07-01T20:00');
  });

  it('skips the hour that daylight saving removes', () => {
    expect(localHour(new Date('2026-03-26T23:59:00Z'), JERUSALEM)).toBe('2026-03-27T01:00');
    expect(localHour(new Date('2026-03-27T00:00:00Z'), JERUSALEM)).toBe('2026-03-27T03:00');
  });

  it('writes midnight as 00, not 24', () => {
    expect(localHour(new Date('2026-12-01T22:10:00Z'), JERUSALEM)).toBe('2026-12-02T00:00');
  });

  it('follows the forecast location, not the viewer', () => {
    const instant = new Date('2026-12-01T12:00:00Z');
    expect(localHour(instant, 'America/New_York')).toBe('2026-12-01T07:00');
    expect(localHour(instant, 'Asia/Tokyo')).toBe('2026-12-01T21:00');
  });
});

describe('findNowIndex', () => {
  const times = ['2026-12-01T18:00', '2026-12-01T19:00', '2026-12-01T20:00'];

  it('finds the current hour', () => {
    expect(findNowIndex(times, new Date('2026-12-01T17:59:00Z'), JERUSALEM)).toBe(1);
  });

  it('returns -1 when now is outside the table', () => {
    expect(findNowIndex(times, new Date('2026-12-03T10:00:00Z'), JERUSALEM)).toBe(-1);
  });
});

describe('wallClock', () => {
  it('keeps the wall-clock date regardless of the device zone', () => {
    expect(wallClock('2026-12-01T00:00').toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });
});
