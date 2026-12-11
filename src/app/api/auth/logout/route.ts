import { cookies } from 'next/headers';
import { API_URL, COOKIE, clearSession } from '@/lib/session';

export async function POST(request: Request) {
  const all = new URL(request.url).searchParams.get('all') === '1';
  const jar = await cookies();
  const refreshToken = jar.get(COOKIE.refresh)?.value;
  const access = jar.get(COOKIE.access)?.value;
  if (all && access) {
    await fetch(`${API_URL}/auth/logout-all`, { method: 'POST', headers: { Authorization: `Bearer ${access}` }, cache: 'no-store' }).catch(() => undefined);
  } else if (refreshToken) {
    await fetch(`${API_URL}/auth/logout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken }), cache: 'no-store' }).catch(() => undefined);
  }
  await clearSession();
  return new Response(null, { status: 204 });
}
