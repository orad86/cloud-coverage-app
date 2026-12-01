export const MODELS = [
  'ecmwf_ifs',
  'gfs_seamless',
  'icon_seamless',
  'ukmo_seamless',
  'jma_seamless',
  'gem_seamless',
] as const;

export type Model = (typeof MODELS)[number];

export const LAYER_VARIABLES = {
  low: 'cloud_cover_low',
  mid: 'cloud_cover_mid',
  high: 'cloud_cover_high',
  total: 'cloud_cover',
} as const;

export type Layer = keyof typeof LAYER_VARIABLES;

export const LAYERS = Object.keys(LAYER_VARIABLES) as Layer[];

export const HOURLY_VARIABLES = [
  ...Object.values(LAYER_VARIABLES),
  'convective_cloud_base',
  'convective_cloud_top',
];

export interface Spread {
  med: number;
  min: number;
  max: number;
  byModel: number[];
}

export interface Hour {
  time: string;
  low: Spread;
  mid: Spread;
  high: Spread;
  total: Spread;
  cumulus: { base: number; top: number } | null;
}

export interface Forecast {
  timezone: string;
  models: readonly Model[];
  through: string;
  hours: Hour[];
}

export interface RawForecast {
  timezone: string;
  hourly: { time: string[] } & Record<string, (number | null)[] | string[]>;
}

export class NoCoverageError extends Error {
  constructor() {
    super('No hour has data from every model');
  }
}

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const value = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return Math.round(value);
}

function spread(values: number[]): Spread {
  return { med: median(values), min: Math.min(...values), max: Math.max(...values), byModel: values };
}

function series(raw: RawForecast, variable: string, model: Model): (number | null)[] {
  return (raw.hourly[`${variable}_${model}`] as (number | null)[] | undefined) ?? [];
}

export function buildForecast(raw: RawForecast): Forecast {
  const { time } = raw.hourly;
  const layers = LAYERS.map((layer) => ({
    layer,
    perModel: MODELS.map((model) => series(raw, LAYER_VARIABLES[layer], model)),
  }));

  // Models publish forecasts of different lengths. Every row has to carry all of
  // them, so the table ends just before the first hour any model has no value for.
  const covered = time.findIndex((_, i) =>
    layers.some(({ perModel }) => perModel.some((values) => values[i] == null)),
  );
  const length = covered === -1 ? time.length : covered;
  if (length === 0) throw new NoCoverageError();

  const base = series(raw, 'convective_cloud_base', 'icon_seamless');
  const top = series(raw, 'convective_cloud_top', 'icon_seamless');

  const hours = time.slice(0, length).map((t, i): Hour => {
    const [low, mid, high, total] = layers.map(({ perModel }) =>
      spread(perModel.map((values) => values[i] as number)),
    );
    const b = base[i];
    const tp = top[i];
    // ICON reports -500 (or 0) when there is no convective cloud.
    const cumulus = b != null && tp != null && b > 0 && tp > 0 ? { base: b, top: tp } : null;
    return { time: t, low, mid, high, total, cumulus };
  });

  return { timezone: raw.timezone, models: MODELS, through: hours[length - 1].time, hours };
}
