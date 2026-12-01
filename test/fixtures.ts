import { HOURLY_VARIABLES, MODELS, type Model, type RawForecast } from '../lib/forecast.ts';

interface Options {
  hours?: number;
  /** Models that stop publishing at this hour index (exclusive). */
  endsAt?: Partial<Record<Model, number>>;
  overrides?: Record<string, (number | null)[]>;
}

/** Model i reports 10 * i percent, so the six values are 0, 10, 20, 30, 40, 50. */
export function makeRaw({ hours = 6, endsAt = {}, overrides = {} }: Options = {}): RawForecast {
  const time = Array.from({ length: hours }, (_, i) => `2026-12-01T${String(i).padStart(2, '0')}:00`);
  const hourly: RawForecast['hourly'] = { time };
  for (const variable of HOURLY_VARIABLES) {
    MODELS.forEach((model, index) => {
      hourly[`${variable}_${model}`] = time.map((_, i) => (i < (endsAt[model] ?? hours) ? index * 10 : null));
    });
  }
  return { timezone: 'Asia/Jerusalem', hourly: { ...hourly, ...overrides } };
}
