import type { Redis } from '@upstash/redis';

// Admin authentication for /admin. Web Crypto only.
//
// The credentials exist only as environment variables. There is no default and no fallback:
// if any of the three is missing, adminConfig() returns null and every admin route answers 404.

export const ADMIN_COOKIE = 'cc_admin';
export const ADMIN_SESSION_SECONDS = 8 * 3600;
export const LOGIN_ATTEMPTS_PER_MINUTE = 5;
const MIN_SECRET_LENGTH = 32;

export interface AdminConfig {
  username: string;
  password: string;
  secret: string;
}

export function adminConfig(env: Record<string, string | undefined> = process.env): AdminConfig | null {
  const username = env.ADMIN_USERNAME;
  const password = env.ADMIN_PASSWORD;
  const secret = env.ADMIN_SESSION_SECRET;
  if (!username || !password || !secret || secret.length < MIN_SECRET_LENGTH) return null;
  return { username, password, secret };
}

const enc = new TextEncoder();

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  return toHex(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
}

async function sha256Hex(value: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', enc.encode(value)));
}

// Compares two hex digests without an early exit. Callers only pass digests, so the length
// check leaks nothing about the input.
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function credentialsMatch(cfg: AdminConfig, username: string, password: string): Promise<boolean> {
  // Hash all four so timing doesn't depend on input length, and evaluate both comparisons so a
  // right username alone is not distinguishable.
  const [u1, u2, p1, p2] = await Promise.all([
    sha256Hex(username),
    sha256Hex(cfg.username),
    sha256Hex(password),
    sha256Hex(cfg.password),
  ]);
  const userOk = constantTimeEqual(u1, u2);
  const passOk = constantTimeEqual(p1, p2);
  return userOk && passOk;
}

// Session cookie value: `{expiryEpochSeconds}.{hex HMAC-SHA256}`. Stateless: logging out clears
// the browser's copy; rotating ADMIN_SESSION_SECRET invalidates every outstanding session.
export async function signSession(secret: string, nowMs = Date.now()): Promise<string> {
  const exp = Math.floor(nowMs / 1000) + ADMIN_SESSION_SECONDS;
  return `${exp}.${await hmacHex(secret, `cc-admin:${exp}`)}`;
}

export async function verifySession(value: string | undefined, secret: string, nowMs = Date.now()): Promise<boolean> {
  if (!value) return false;
  const parts = value.split('.');
  if (parts.length !== 2) return false;
  const [expStr, sig] = parts;
  if (!/^\d{1,12}$/.test(expStr)) return false;
  if (Number(expStr) * 1000 <= nowMs) return false;
  return constantTimeEqual(sig, await hmacHex(secret, `cc-admin:${expStr}`));
}

export function readCookie(request: Request, name: string): string | undefined {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const eq = part.indexOf('=');
    if (eq !== -1 && part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return undefined;
}

export function hasSession(request: Request, cfg: AdminConfig): Promise<boolean> {
  return verifySession(readCookie(request, ADMIN_COOKIE), cfg.secret);
}

const COOKIE_ATTRS = 'Path=/admin; HttpOnly; Secure; SameSite=Strict';

export function sessionCookie(value: string): string {
  return `${ADMIN_COOKIE}=${value}; ${COOKIE_ATTRS}; Max-Age=${ADMIN_SESSION_SECONDS}`;
}

export function clearedCookie(): string {
  return `${ADMIN_COOKIE}=; ${COOKIE_ATTRS}; Max-Age=0`;
}

/**
 * Fixed one-minute window per IP. Fails closed: if Redis is missing or unreachable, nobody can
 * log in (the dashboard has nothing to show without Redis anyway).
 */
export async function loginAllowed(redis: Redis | null, ip: string): Promise<boolean> {
  if (!redis) return false;
  try {
    const key = `ratelimit:admin:${ip}`;
    const p = redis.pipeline();
    p.incr(key);
    p.expire(key, 60, 'NX');
    const [count] = (await p.exec()) as [number, unknown];
    return count <= LOGIN_ATTEMPTS_PER_MINUTE;
  } catch {
    return false;
  }
}

/** Truncate an IP to /24 (IPv4) or /64 (IPv6) before it goes into a log line. */
export function maskIp(ip: string): string {
  if (ip.includes(':')) return `${ip.split(':').slice(0, 4).join(':')}::/64`;
  const parts = ip.split('.');
  return parts.length === 4 ? `${parts[0]}.${parts[1]}.${parts[2]}.0/24` : 'unknown';
}
