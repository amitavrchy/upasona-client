import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory cookie jar standing in for next/headers.
type Cookie = { value: string; opts?: Record<string, unknown> };
const jar = new Map<string, Cookie>();
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.9' }),
  cookies: async () => ({
    get: (n: string) => (jar.has(n) ? { name: n, value: jar.get(n)!.value } : undefined),
    has: (n: string) => jar.has(n),
    set: (n: string, value: string, opts?: Record<string, unknown>) => void jar.set(n, { value, opts }),
    delete: (n: string) => void jar.delete(n),
  }),
}));

const { COOKIE, SESSION_MAX_AGE, clearSession, refreshSession, setSession, signInWith } = await import('./session');
const { resetRefreshCache } = await import('./refresh');
const { POST: logout } = await import('@/app/api/auth/logout/route');
const { POST: refreshRoute } = await import('@/app/api/auth/refresh/route');
const { POST: otpRequest } = await import('@/app/api/auth/otp-request/route');
const { POST: otpVerify } = await import('@/app/api/auth/otp-verify/route');
const { GET: proxy, POST: proxyPost } = await import('@/app/api/proxy/[...path]/route');

type Call = { url: string; init: RequestInit };
let calls: Call[];
let responder: (url: string, init: RequestInit) => Response | Promise<Response>;

beforeEach(() => {
  jar.clear();
  resetRefreshCache();
  calls = [];
  responder = () => Response.json({});
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL, init: RequestInit = {}) => {
      const url = String(input);
      calls.push({ url, init });
      return responder(url, init);
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const ctx = (...path: string[]) => ({ params: Promise.resolve({ path }) }) as never;
const req = (url: string, init?: RequestInit) => {
  const r = new Request(url, init) as Request & { nextUrl: URL };
  r.nextUrl = new URL(url);
  return r as never;
};

describe('session cookies', () => {
  it('stores tokens httpOnly with a readable signed-in flag', async () => {
    await setSession({ accessToken: 'a1', refreshToken: 'r1', expiresIn: 900 });
    expect(jar.get(COOKIE.access)).toMatchObject({ value: 'a1', opts: { httpOnly: true, maxAge: 870, sameSite: 'lax' } });
    expect(SESSION_MAX_AGE).toBe(31536000);
    expect(jar.get(COOKIE.refresh)?.opts).toMatchObject({ httpOnly: true, maxAge: 31536000, path: '/' });
    expect(jar.get(COOKIE.signedIn)).toMatchObject({ value: '1', opts: { httpOnly: false, maxAge: 31536000 } });
    await clearSession();
    expect(jar.size).toBe(0);
  });

  it('refreshes with the refresh cookie and clears the session when refused', async () => {
    expect(await refreshSession()).toEqual({ status: 'ended' });
    expect(calls).toHaveLength(0);

    jar.set(COOKIE.refresh, { value: 'r1' });
    responder = () => Response.json({ accessToken: 'a2', refreshToken: 'r2' });
    expect(await refreshSession()).toMatchObject({ status: 'ok', tokens: { accessToken: 'a2' } });
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ refreshToken: 'r1' });
    expect(jar.get(COOKIE.refresh)).toMatchObject({ value: 'r2', opts: { maxAge: 31536000 } });
    expect(jar.get(COOKIE.signedIn)?.opts).toMatchObject({ maxAge: 31536000 });

    responder = () => new Response(null, { status: 401 });
    expect(await refreshSession()).toEqual({ status: 'ended' });
    expect(jar.size).toBe(0);
  });

  it('keeps the session when the API is unreachable', async () => {
    jar.set(COOKIE.refresh, { value: 'r1' });
    jar.set(COOKIE.signedIn, { value: '1' });
    responder = () => new Response(null, { status: 503 });
    expect(await refreshSession()).toEqual({ status: 'unavailable' });
    responder = () => {
      throw new TypeError('fetch failed');
    };
    expect(await refreshSession()).toEqual({ status: 'unavailable' });
    expect(jar.get(COOKIE.refresh)?.value).toBe('r1');
    expect(jar.has(COOKIE.signedIn)).toBe(true);
  });

  it('shares one refresh between concurrent requests (rotation-safe)', async () => {
    jar.set(COOKIE.refresh, { value: 'r1' });
    responder = async () => {
      await new Promise((r) => setTimeout(r, 5));
      return Response.json({ accessToken: 'a2', refreshToken: 'r2', expiresIn: 900 });
    };
    const out = await Promise.all([refreshSession(), refreshSession(), refreshSession()]);
    expect(out.every((o) => o.status === 'ok')).toBe(true);
    expect(calls).toHaveLength(1);
    // A request that still carried the old token right after the rotation gets the same pair.
    jar.set(COOKIE.refresh, { value: 'r1' });
    expect(await refreshSession()).toMatchObject({ status: 'ok', tokens: { refreshToken: 'r2' } });
    expect(calls).toHaveLength(1);
  });

  it('opens a session from a sign-in and never returns the tokens to the page', async () => {
    responder = () => Response.json({ accessToken: 'a', refreshToken: 'r', user: { id: 'u1' }, isNewUser: true });
    const res = await signInWith('/auth/otp/verify', new Request('http://x/api/auth/otp-verify', { method: 'POST', body: '{"code":"1"}' }));
    const body = await res.json();
    expect(body).toEqual({ user: { id: 'u1' }, isNewUser: true });
    expect(JSON.stringify(body)).not.toContain('"a"');
    expect(jar.get(COOKIE.access)?.value).toBe('a');

    jar.clear();
    responder = () => Response.json({ message: 'Invalid code' }, { status: 400 });
    const bad = await signInWith('/auth/otp/verify', new Request('http://x', { method: 'POST', body: '{}' }));
    expect(bad.status).toBe(400);
    expect(jar.size).toBe(0);
  });
});

describe('proxy route', () => {
  it('forwards with the access token, query and selected headers', async () => {
    jar.set(COOKIE.access, { value: 'a1' });
    jar.set(COOKIE.refresh, { value: 'r1' });
    responder = () => Response.json({ ok: true }, { headers: { 'retry-after': '3', 'set-cookie': 'x=1' } });
    const res = await proxy(req('http://web/api/proxy/me?x=1', { headers: { 'accept-language': 'hi', cookie: 'uc_at=a1', 'idempotency-key': 'k12345678' } }), ctx('me'));
    expect(calls[0]!.url).toBe('http://localhost:3000/me?x=1');
    const h = calls[0]!.init.headers as Headers;
    expect(h.get('authorization')).toBe('Bearer a1');
    expect(h.get('accept-language')).toBe('hi');
    expect(h.get('idempotency-key')).toBe('k12345678');
    expect(h.get('cookie')).toBeNull();
    expect(res.headers.get('retry-after')).toBe('3');
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('blocks admin and auth routes', async () => {
    for (const p of [['admin', 'users'], ['auth', 'refresh'], ['docs'], ['health']]) {
      const res = await proxy(req(`http://web/api/proxy/${p.join('/')}`), ctx(...p));
      expect(res.status).toBe(404);
    }
    expect(calls).toHaveLength(0);
  });

  it('refreshes once on 401 and retries with the new token', async () => {
    jar.set(COOKIE.access, { value: 'old' });
    jar.set(COOKIE.refresh, { value: 'r1' });
    responder = (url, init) => {
      if (url.endsWith('/auth/refresh')) return Response.json({ accessToken: 'new', refreshToken: 'r2' });
      const auth = (init.headers as Headers).get('authorization');
      return auth === 'Bearer new' ? Response.json({ id: 'u1' }) : new Response(null, { status: 401 });
    };
    const res = await proxyPost(req('http://web/api/proxy/sync', { method: 'POST', body: '{"changes":{}}', headers: { 'content-type': 'application/json' } }), ctx('sync'));
    expect(res.status).toBe(200);
    expect(calls.map((c) => c.url.replace('http://localhost:3000', ''))).toEqual(['/sync', '/auth/refresh', '/sync']);
    expect(new TextDecoder().decode(calls[2]!.init.body as ArrayBuffer)).toBe('{"changes":{}}');
  });

  it('reports session_ended and clears cookies when refresh fails', async () => {
    jar.set(COOKIE.access, { value: 'old' });
    jar.set(COOKIE.refresh, { value: 'r1' });
    jar.set(COOKIE.signedIn, { value: '1' });
    responder = () => new Response(null, { status: 401 });
    const res = await proxy(req('http://web/api/proxy/me'), ctx('me'));
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ errorCode: 'session_ended' });
    expect(jar.size).toBe(0);
  });

  it('refreshes before forwarding when the access cookie has lapsed', async () => {
    jar.set(COOKIE.refresh, { value: 'r1' });
    responder = (url, init) => {
      if (url.endsWith('/auth/refresh')) return Response.json({ accessToken: 'new', refreshToken: 'r2', expiresIn: 900 });
      return Response.json({ auth: (init.headers as Headers).get('authorization') });
    };
    const res = await proxy(req('http://web/api/proxy/me'), ctx('me'));
    expect(await res.json()).toEqual({ auth: 'Bearer new' });
    expect(jar.get(COOKIE.refresh)).toMatchObject({ value: 'r2', opts: { maxAge: 31536000 } });
  });

  it('keeps the session and answers 503 when the refresh cannot reach the API', async () => {
    jar.set(COOKIE.access, { value: 'old' });
    jar.set(COOKIE.refresh, { value: 'r1' });
    responder = (url) => (url.endsWith('/auth/refresh') ? new Response(null, { status: 502 }) : new Response(null, { status: 401 }));
    const res = await proxy(req('http://web/api/proxy/me'), ctx('me'));
    expect(res.status).toBe(503);
    expect(jar.get(COOKIE.refresh)?.value).toBe('r1');
  });

  it('lets guests through without a token', async () => {
    responder = () => Response.json([]);
    const res = await proxy(req('http://web/api/proxy/scripture/texts'), ctx('scripture', 'texts'));
    expect(res.status).toBe(200);
    expect((calls[0]!.init.headers as Headers).get('authorization')).toBeNull();
  });
});

describe('auth routes', () => {
  it('sends and verifies email codes only, never SMS', async () => {
    const post = (body: unknown) => new Request('http://web/api/auth/otp', { method: 'POST', body: JSON.stringify(body) });
    expect((await otpRequest(post({ channel: 'sms', destination: '+8801712345678' }))).status).toBe(400);
    expect((await otpVerify(post({ channel: 'sms', destination: '+8801712345678', code: '123456' }))).status).toBe(400);
    expect(calls).toHaveLength(0);
    responder = () => Response.json({ expiresIn: 600 });
    expect((await otpRequest(post({ channel: 'email', destination: 'a@b.co' }))).status).toBe(200);
    expect(calls[0]!.url).toBe('http://localhost:3000/auth/otp/request');
  });

  it('logout revokes the refresh token at the API and clears every auth cookie', async () => {
    jar.set(COOKIE.access, { value: 'a1' });
    jar.set(COOKIE.refresh, { value: 'r1' });
    jar.set(COOKIE.signedIn, { value: '1' });
    const res = await logout(new Request('http://web/api/auth/logout', { method: 'POST' }));
    expect(res.status).toBe(204);
    expect(calls[0]!.url).toBe('http://localhost:3000/auth/logout');
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ refreshToken: 'r1' });
    expect(jar.size).toBe(0);
  });

  it('logout still clears cookies when the API is down', async () => {
    jar.set(COOKIE.refresh, { value: 'r1' });
    jar.set(COOKIE.signedIn, { value: '1' });
    responder = () => {
      throw new TypeError('fetch failed');
    };
    expect((await logout(new Request('http://web/api/auth/logout', { method: 'POST' }))).status).toBe(204);
    expect(jar.size).toBe(0);
  });

  it('silent refresh route renews cookies or reports the ended session', async () => {
    expect((await refreshRoute()).status).toBe(401);
    jar.set(COOKIE.refresh, { value: 'r1' });
    responder = () => Response.json({ accessToken: 'a2', refreshToken: 'r2', expiresIn: 900 });
    expect((await refreshRoute()).status).toBe(204);
    expect(jar.get(COOKIE.refresh)).toMatchObject({ value: 'r2', opts: { maxAge: 31536000 } });
    responder = () => new Response(null, { status: 401 });
    const ended = await refreshRoute();
    expect(ended.status).toBe(401);
    expect(await ended.json()).toMatchObject({ errorCode: 'session_ended' });
    expect(jar.size).toBe(0);
  });
});
