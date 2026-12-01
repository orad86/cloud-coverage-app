import { Redis } from '@upstash/redis';

let client: Redis | null | undefined;

/**
 * Upstash Redis via its REST API (fetch-based, so it runs in the Edge middleware and in Node
 * functions alike). `null` when the Vercel Upstash integration's env vars are missing.
 */
export function getRedis(): Redis | null {
  if (client !== undefined) return client;
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  client = url && token ? new Redis({ url, token }) : null;
  return client;
}
