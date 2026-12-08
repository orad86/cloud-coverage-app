import { describe, expect, it } from 'vitest';
import {
  ADMIN_SESSION_SECONDS,
  adminConfig,
  credentialsMatch,
  loginAllowed,
  maskIp,
  readCookie,
  signSession,
  verifySession,
} from '../lib/admin-auth.ts';
import { fakeRedis } from './fake-redis.ts';

const random = () => crypto.randomUUID();
const secret = `${random()}${random()}`;

describe('adminConfig', () => {
  const full = { ADMIN_USERNAME: 'a', ADMIN_PASSWORD: 'b', ADMIN_SESSION_SECRET: secret };

  it('needs all three variables', () => {
    expect(adminConfig(full)).toEqual({ username: 'a', password: 'b', secret });
    expect(adminConfig({ ...full, ADMIN_USERNAME: '' })).toBeNull();
    expect(adminConfig({ ...full, ADMIN_PASSWORD: undefined })).toBeNull();
    expect(adminConfig({})).toBeNull();
  });

  it('rejects a short session secret', () => {
    expect(adminConfig({ ...full, ADMIN_SESSION_SECRET: 'x'.repeat(31) })).toBeNull();
  });
});

describe('credentialsMatch', () => {
  const cfg = { username: random(), password: random(), secret };

  it('accepts the right pair only', async () => {
    expect(await credentialsMatch(cfg, cfg.username, cfg.password)).toBe(true);
    expect(await credentialsMatch(cfg, cfg.username, random())).toBe(false);
    expect(await credentialsMatch(cfg, random(), cfg.password)).toBe(false);
    expect(await credentialsMatch(cfg, '', '')).toBe(false);
  });
});

describe('sessions', () => {
  const now = Date.parse('2026-12-01T12:00:00Z');

  it('verifies its own cookie until it expires', async () => {
    const value = await signSession(secret, now);
    expect(await verifySession(value, secret, now)).toBe(true);
    expect(await verifySession(value, secret, now + (ADMIN_SESSION_SECONDS - 1) * 1000)).toBe(true);
    expect(await verifySession(value, secret, now + ADMIN_SESSION_SECONDS * 1000)).toBe(false);
  });

  it('rejects tampering, other secrets and junk', async () => {
    const value = await signSession(secret, now);
    const [exp, sig] = value.split('.');
    expect(await verifySession(`${Number(exp) + 3600}.${sig}`, secret, now)).toBe(false);
    expect(await verifySession(`${exp}.${sig.replace(/.$/, (c) => (c === '0' ? '1' : '0'))}`, secret, now)).toBe(false);
    expect(await verifySession(value, `${secret}x`, now)).toBe(false);
    for (const junk of [undefined, '', 'abc', '1.2.3', `x${exp}.${sig}`]) {
      expect(await verifySession(junk, secret, now)).toBe(false);
    }
  });
});

describe('readCookie', () => {
  it('finds a cookie among others', () => {
    const request = new Request('http://localhost/admin', { headers: { cookie: 'a=1; cc_admin=123.abc; b=2' } });
    expect(readCookie(request, 'cc_admin')).toBe('123.abc');
    expect(readCookie(request, 'missing')).toBeUndefined();
  });
});

describe('loginAllowed', () => {
  it('allows five attempts a minute per IP', async () => {
    const { redis, ttls } = fakeRedis();
    const results = [];
    for (let i = 0; i < 6; i++) results.push(await loginAllowed(redis, '203.0.113.9'));
    expect(results).toEqual([true, true, true, true, true, false]);
    expect(await loginAllowed(redis, '203.0.113.10')).toBe(true);
    expect(ttls.get('ratelimit:admin:203.0.113.9')).toBe(60);
  });

  it('fails closed without Redis', async () => {
    expect(await loginAllowed(null, '203.0.113.9')).toBe(false);
  });
});

describe('maskIp', () => {
  it('truncates to /24 and /64', () => {
    expect(maskIp('203.0.113.9')).toBe('203.0.113.0/24');
    expect(maskIp('2001:db8:1:2:3:4:5:6')).toBe('2001:db8:1:2::/64');
    expect(maskIp('unknown')).toBe('unknown');
  });
});
