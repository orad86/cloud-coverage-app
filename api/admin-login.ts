import { ipAddress } from '@vercel/functions';
import {
  adminConfig,
  credentialsMatch,
  hasSession,
  loginAllowed,
  maskIp,
  sessionCookie,
  signSession,
} from '../lib/admin-auth.ts';
import { loginPage } from '../lib/admin-page.ts';
import { html, notFound, redirect } from '../lib/http.ts';
import { getRedis } from '../lib/redis.ts';

// GET/POST /admin/login (rewritten to /api/admin-login).
export async function GET(request: Request): Promise<Response> {
  const cfg = adminConfig();
  if (!cfg) return notFound();
  if (await hasSession(request, cfg)) return redirect('/admin');
  return html(loginPage());
}

export async function POST(request: Request): Promise<Response> {
  const cfg = adminConfig();
  if (!cfg) return notFound();

  // Only Vercel's verified client IP: a client-supplied x-forwarded-for could be rotated to dodge
  // the rate limit.
  const ip = ipAddress(request) ?? 'unknown';
  const log = (outcome: string) => console.info(JSON.stringify({ event: 'admin.login', outcome, ip: maskIp(ip) }));

  if (!(await loginAllowed(getRedis(), ip))) {
    log('rate_limited');
    return html(loginPage('Too many attempts (or stats storage is unavailable). Try again in a minute.'), 429);
  }

  const form = await request.formData().catch(() => null);
  const username = form?.get('username');
  const password = form?.get('password');
  const ok =
    typeof username === 'string' && typeof password === 'string' && (await credentialsMatch(cfg, username, password));
  if (!ok) {
    log('failed');
    return html(loginPage('Wrong username or password.'), 401);
  }

  log('success');
  return redirect('/admin', { 'Set-Cookie': sessionCookie(await signSession(cfg.secret)) });
}
