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

const { COOKIE, clearSession, refreshSession, setSession, signInWith } = await import('./session');
const { GET: proxy, POST: proxyPost } = await import('@/app/api/proxy/[...path]/route');

type Call = { url: string; init: RequestInit };
let calls: Call[];
let responder: (url: string, init: RequestInit) => Response | Promise<Response>;

beforeEach(() => {
  jar.clear();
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
    expect(jar.get(COOKIE.refresh)?.opts).toMatchObject({ httpOnly: true });
    expect(jar.get(COOKIE.signedIn)).toMatchObject({ value: '1', opts: { httpOnly: false } });
    await clearSession();
    expect(jar.size).toBe(0);
  });

  it('refreshes with the refresh cookie and clears the session when refused', async () => {
    expect(await refreshSession()).toBeNull();
    expect(calls).toHaveLength(0);

    jar.set(COOKIE.refresh, { value: 'r1' });
    responder = () => Response.json({ accessToken: 'a2', refreshToken: 'r2' });
    expect(await refreshSession()).toBe('a2');
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ refreshToken: 'r1' });
    expect(jar.get(COOKIE.refresh)?.value).toBe('r2');

    responder = () => new Response(null, { status: 401 });
    expect(await refreshSession()).toBeNull();
    expect(jar.size).toBe(0);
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

  it('lets guests through without a token', async () => {
    responder = () => Response.json([]);
    const res = await proxy(req('http://web/api/proxy/scripture/texts'), ctx('scripture', 'texts'));
    expect(res.status).toBe(200);
    expect((calls[0]!.init.headers as Headers).get('authorization')).toBeNull();
  });
});
