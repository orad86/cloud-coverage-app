import { adminConfig, hasSession } from '../lib/admin-auth.ts';
import { dashboardPage, parseRange } from '../lib/admin-page.ts';
import { html, notFound, redirect } from '../lib/http.ts';
import { getRedis } from '../lib/redis.ts';
import { addDays, lastNDates, readDays, statsTime, summarize, type UsageSummary } from '../lib/stats.ts';

// GET /admin (rewritten to /api/admin): the usage dashboard.
export async function GET(request: Request): Promise<Response> {
  const cfg = adminConfig();
  if (!cfg) return notFound();
  if (!(await hasSession(request, cfg))) return redirect('/admin/login');

  const range = parseRange(new URL(request.url).searchParams.get('range'));
  const now = new Date();
  let summary: UsageSummary | null = null;
  const redis = getRedis();
  if (redis) {
    try {
      const today = statsTime(now).date;
      const current = lastNDates(today, range);
      const previous = lastNDates(addDays(today, -range), range);
      const days = await readDays(redis, [...current, ...previous]);
      summary = summarize(days.slice(0, range), days.slice(range));
    } catch (err) {
      console.error(JSON.stringify({ event: 'admin.stats.read_failed', error: String(err) }));
    }
  }
  return html(dashboardPage(summary, range, now));
}
