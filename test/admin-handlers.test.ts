import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Redis } from '@upstash/redis';
import { fakeRedis } from './fake-redis.ts';

let redis: Redis | null = null;
vi.mock('../lib/redis.ts', () => ({ getRedis: () => redis }));

const { GET: dashboard } = await import('../api/admin.ts');
const { GET: loginForm, POST: login } = await import('../api/admin-login.ts');
const { POST: logout } = await import('../api/admin-logout.ts');
const { recordForecast, statsTime } = await import('../lib/stats.ts');
const { signSession } = await import('../lib/admin-auth.ts');

const username = crypto.randomUUID();
const password = crypto.randomUUID();
const secret = `${crypto.randomUUID()}${crypto.randomUUID()}`;

function configure() {
  vi.stubEnv('ADMIN_USERNAME', username);
  vi.stubEnv('ADMIN_PASSWORD', password);
  vi.stubEnv('ADMIN_SESSION_SECRET', secret);
}

const loginRequest = (user: string, pass: string, ip = '203.0.113.9') =>
  new Request('http://localhost/admin/login', {
    method: 'POST',
    headers: { 'x-real-ip': ip },
    body: new URLSearchParams({ username: user, password: pass }),
  });

const withSession = async (path = '/admin') =>
  new Request(`http://localhost${path}`, { headers: { cookie: `cc_admin=${await signSession(secret)}` } });

beforeEach(() => {
  redis = fakeRedis().redis;
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('admin routes without configuration', () => {
  it('all answer 404', async () => {
    vi.stubEnv('ADMIN_USERNAME', '');
    expect((await dashboard(new Request('http://localhost/admin'))).status).toBe(404);
    expect((await loginForm(new Request('http://localhost/admin/login'))).status).toBe(404);
    expect((await login(loginRequest('a', 'b'))).status).toBe(404);
    expect((await logout()).status).toBe(404);
  });
});

describe('login', () => {
  beforeEach(configure);

  it('redirects the dashboard to the login form without a session', async () => {
    const response = await dashboard(new Request('http://localhost/admin'));
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/admin/login');
  });

  it('serves the form, or skips it with a session', async () => {
    const form = await loginForm(new Request('http://localhost/admin/login'));
    expect(form.status).toBe(200);
    expect(await form.text()).toContain('name="password"');
    expect((await loginForm(await withSession('/admin/login'))).headers.get('location')).toBe('/admin');
  });

  it('rejects wrong credentials', async () => {
    const response = await login(loginRequest(username, 'wrong'));
    expect(response.status).toBe(401);
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(await response.text()).toContain('Wrong username or password');
  });

  it('sets a strict, http-only session cookie on success', async () => {
    const response = await login(loginRequest(username, password));
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/admin');
    const cookie = response.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(/^cc_admin=\d+\.[0-9a-f]{64};/);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/admin');
  });

  it('rate-limits the sixth attempt in a minute, even with the right password', async () => {
    for (let i = 0; i < 5; i++) await login(loginRequest(username, 'wrong'));
    expect((await login(loginRequest(username, password))).status).toBe(429);
    expect((await login(loginRequest(username, password, '198.51.100.1'))).status).toBe(303);
  });

  it('ignores a rotated x-forwarded-for when counting attempts', async () => {
    const spoofed = (i: number) => {
      const request = loginRequest(username, 'wrong');
      request.headers.set('x-forwarded-for', `192.0.2.${i}`);
      return request;
    };
    for (let i = 0; i < 5; i++) await login(spoofed(i));
    expect((await login(spoofed(99))).status).toBe(429);
  });

  it('refuses logins when Redis is missing', async () => {
    redis = null;
    expect((await login(loginRequest(username, password))).status).toBe(429);
  });

  it('logs out by clearing the cookie', async () => {
    const response = await logout();
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/admin/login');
    expect(response.headers.get('set-cookie')).toMatch(/^cc_admin=;.*Max-Age=0/);
  });
});

describe('dashboard', () => {
  beforeEach(configure);

  it('renders the counts recorded today', async () => {
    await recordForecast(redis!, false, 'Tel Aviv');
    await recordForecast(redis!, false, '<script>');
    await recordForecast(redis!, true, 'Unknown');
    const response = await dashboard(await withSession());
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const page = await response.text();
    expect(page).toContain('Forecasts · today');
    expect(page).toMatch(/<div class="value num">2<\/div>/);
    expect(page).toContain('Tel Aviv');
    expect(page).toContain('&#60;script&#62;');
    expect(page).not.toContain('<script>');
    expect(page).toContain(`${statsTime(new Date()).date}`);
  });

  it('honours the range and defaults to 30 days', async () => {
    expect(await (await dashboard(await withSession('/admin?range=7'))).text()).toContain('last 7 days');
    expect(await (await dashboard(await withSession('/admin?range=999'))).text()).toContain('last 30 days');
  });

  it('shows a banner when Redis is missing', async () => {
    redis = null;
    const page = await (await dashboard(await withSession())).text();
    expect(page).toContain('Stats unavailable');
  });
});
