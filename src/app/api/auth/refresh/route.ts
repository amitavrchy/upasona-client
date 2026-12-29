import { cookies } from 'next/headers';
import { COOKIE, refreshSession } from '@/lib/session';

/** Silent refresh for the browser: 204 with fresh cookies, 401 when the session is over. */
export async function POST() {
  const jar = await cookies();
  if (!jar.has(COOKIE.refresh)) return Response.json({ statusCode: 401, message: 'Not signed in.', errorCode: 'session_ended' }, { status: 401 });
  const r = await refreshSession();
  if (r.status === 'ok') return new Response(null, { status: 204 });
  if (r.status === 'ended') return Response.json({ statusCode: 401, message: 'Your session has ended. Sign in again.', errorCode: 'session_ended' }, { status: 401 });
  return Response.json({ statusCode: 503, message: 'Could not reach the server. Try again.', errorCode: 'refresh_unavailable' }, { status: 503 });
}
