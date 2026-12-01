import type { Redis } from '@upstash/redis';

/** In-memory stand-in for the few Upstash commands the stats and login code use. */
export function fakeRedis() {
  const hashes = new Map<string, Record<string, number>>();
  const counters = new Map<string, number>();
  const ttls = new Map<string, number>();

  const commands = {
    hincrby(key: string, field: string, by: number) {
      const hash = hashes.get(key) ?? {};
      hash[field] = (hash[field] ?? 0) + by;
      hashes.set(key, hash);
      return hash[field];
    },
    hgetall(key: string) {
      return hashes.get(key) ?? null;
    },
    incr(key: string) {
      const value = (counters.get(key) ?? 0) + 1;
      counters.set(key, value);
      return value;
    },
    expire(key: string, seconds: number, option?: string) {
      if (option === 'NX' && ttls.has(key)) return 0;
      ttls.set(key, seconds);
      return 1;
    },
  };

  const redis = {
    pipeline() {
      const queue: (() => unknown)[] = [];
      const p = {
        hincrby: (...a: [string, string, number]) => (queue.push(() => commands.hincrby(...a)), p),
        hgetall: (...a: [string]) => (queue.push(() => commands.hgetall(...a)), p),
        incr: (...a: [string]) => (queue.push(() => commands.incr(...a)), p),
        expire: (...a: [string, number, string?]) => (queue.push(() => commands.expire(...a)), p),
        exec: async () => queue.map((run) => run()),
      };
      return p;
    },
  };

  return { redis: redis as unknown as Redis, hashes, counters, ttls };
}
