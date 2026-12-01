import { adminConfig, clearedCookie } from '../lib/admin-auth.ts';
import { notFound, redirect } from '../lib/http.ts';

// POST /admin/logout (rewritten to /api/admin-logout). Sessions are stateless, so logging out
// only clears the browser's cookie.
export async function POST(): Promise<Response> {
  if (!adminConfig()) return notFound();
  return redirect('/admin/login', { 'Set-Cookie': clearedCookie() });
}
