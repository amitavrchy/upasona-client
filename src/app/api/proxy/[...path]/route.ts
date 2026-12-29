import { cookies } from 'next/headers';
import { type NextRequest } from 'next/server';
import { API_URL, COOKIE, clearSession, refreshSession } from '@/lib/session';
import { isStaffApiRoute } from '@/lib/staff';
import { visitorIpHeaders } from '@/lib/visitor-ip';

/**
 * Backend-for-frontend: forwards /api/proxy/<path> to the API with the access token from
 * the httpOnly cookie, refreshing first when the access cookie has lapsed and once on 401. Guests pass through without a token (the API
 * serves public content and answers 401 for account routes). Auth routes and the admin API
 * are not reachable from here, except the few staff tools the mobile app also has (the API
 * still checks the caller's role). Response bodies stream, so chat SSE arrives as it is written.
 */
const BLOCKED = [/^admin(\/|$)/, /^auth(\/|$)/, /^analytics\/(overview|engagement|funnels|history|popular)/, /^docs/, /^(health|ready)$/];

async function forward(request: NextRequest, path: string, token: string | undefined) {
  const url = new URL(`${API_URL}/${path}`);
  request.nextUrl.searchParams.forEach((v, k) => url.searchParams.append(k, v));
  const headers = new Headers();
  for (const h of ['content-type', 'accept', 'accept-language', 'idempotency-key', 'x-timezone', 'x-parental-gate']) {
    const v = request.headers.get(h);
    if (v) headers.set(h, v);
  }
  if (token) headers.set('authorization', `Bearer ${token}`);
  // The visitor's address, so the API's per-visitor rate limits see them and not this server.
  for (const [k, v] of Object.entries(visitorIpHeaders(request.headers))) headers.set(k, v);
  const hasBody = !['GET', 'HEAD'].includes(request.method);
  return fetch(url, {
    method: request.method,
    headers,
    body: hasBody ? await request.clone().arrayBuffer() : undefined,
    cache: 'no-store',
    redirect: 'manual',
    signal: request.signal,
  });
}

const sessionEnded = () => Response.json({ statusCode: 401, message: 'Your session has ended. Sign in again.', errorCode: 'session_ended' }, { status: 401 });

async function handle(request: NextRequest, ctx: RouteContext<'/api/proxy/[...path]'>) {
  const path = (await ctx.params).path.map(encodeURIComponent).join('/');
  if (BLOCKED.some((re) => re.test(path)) && !isStaffApiRoute(request.method, path)) return Response.json({ statusCode: 404, message: 'Not found' }, { status: 404 });
  const jar = await cookies();
  const hadSession = jar.has(COOKIE.refresh);
  let token = jar.get(COOKIE.access)?.value;
  if (!token && hadSession) {
    const r = await refreshSession();
    if (r.status === 'ok') token = r.tokens.accessToken;
  }
  let res = await forward(request, path, token);
  if (res.status === 401 && hadSession) {
    const r = await refreshSession();
    if (r.status === 'ended') return sessionEnded();
    if (r.status === 'unavailable') return Response.json({ statusCode: 503, message: 'Could not reach the server. Try again.', errorCode: 'refresh_unavailable' }, { status: 503, headers: { 'retry-after': '5' } });
    res = await forward(request, path, r.tokens.accessToken);
    if (res.status === 401) {
      await clearSession();
      return sessionEnded();
    }
  }
  const out = new Headers();
  for (const h of ['content-type', 'content-disposition', 'retry-after', 'cache-control', 'location']) {
    const v = res.headers.get(h);
    if (v) out.set(h, v);
  }
  if (out.get('content-type')?.includes('text/event-stream')) out.set('x-accel-buffering', 'no');
  return new Response(res.status === 204 ? null : res.body, { status: res.status, headers: out });
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
