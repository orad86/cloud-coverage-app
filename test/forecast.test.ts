import { describe, expect, it } from 'vitest';
import { buildForecast, median, NoCoverageError } from '../lib/forecast.ts';
import { makeRaw } from './fixtures.ts';

describe('median', () => {
  it('takes the middle of an odd count', () => {
    expect(median([30, 10, 20])).toBe(20);
  });

  it('averages the two middle values of an even count and rounds', () => {
    expect(median([10, 20, 30, 40])).toBe(25);
    expect(median([1, 2, 3, 4])).toBe(3);
  });
});

describe('buildForecast', () => {
  it('summarises the six models for every layer', () => {
    const { hours, models } = buildForecast(makeRaw());
    expect(models).toHaveLength(6);
    expect(hours[0].low).toEqual({ med: 25, min: 0, max: 50, byModel: [0, 10, 20, 30, 40, 50] });
    expect(hours[0].total.byModel).toHaveLength(6);
  });

  it('ends the table before the first hour any model has no data for', () => {
    const forecast = buildForecast(makeRaw({ hours: 10, endsAt: { ukmo_seamless: 7, jma_seamless: 9 } }));
    expect(forecast.hours).toHaveLength(7);
    expect(forecast.through).toBe('2026-12-01T06:00');
  });

  it('fails when no hour is covered by every model', () => {
    expect(() => buildForecast(makeRaw({ endsAt: { gem_seamless: 0 } }))).toThrow(NoCoverageError);
  });
});
