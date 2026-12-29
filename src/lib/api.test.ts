import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { ApiError, api, call, collectPages, configureApi, fillPath, flattenPages, nextCursor, queryString, type BodyOf, type QueryOf } from './api';

type Captured = { url: string; init: RequestInit };
let calls: Captured[] = [];

function respond(status: number, body?: unknown, headers: Record<string, string> = {}) {
  return vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const h = new Headers(headers);
    if (body !== undefined && !h.has('content-type')) h.set('content-type', 'application/json');
    return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: h });
  });
}

beforeEach(() => {
  calls = [];
  configureApi({ locale: () => 'hi', timezone: () => 'Asia/Dhaka', onSessionEnded: () => undefined });
});
afterEach(() => vi.unstubAllGlobals());

describe('queryString', () => {
  it('skips empty values and repeats arrays', () => {
    expect(queryString({ a: 1, b: '', c: null, d: undefined, e: ['x', 'y'], f: false })).toBe('?a=1&e=x&e=y&f=false');
    expect(queryString({})).toBe('');
  });
});

describe('api', () => {
  it('calls the proxy with locale, timezone and JSON body', async () => {
    vi.stubGlobal('fetch', respond(200, { ok: true }));
    await expect(api('/me', { body: { a: 1 }, query: { lang: 'hi' } })).resolves.toEqual({ ok: true });
    const { url, init } = calls[0]!;
    expect(url).toBe('/api/proxy/me?lang=hi');
    expect(init.method).toBe('POST');
    const h = init.headers as Record<string, string>;
    expect(h['Accept-Language']).toBe('hi');
    expect(h['X-Timezone']).toBe('Asia/Dhaka');
    expect(h['Content-Type']).toBe('application/json');
    expect(init.body).toBe('{"a":1}');
  });

  it('adds an idempotency key when asked', async () => {
    vi.stubGlobal('fetch', respond(201, {}));
    await api('/sync', { body: {}, idempotencyKey: true });
    await api('/sync', { body: {}, idempotencyKey: 'fixed-key' });
    const keys = calls.map((c) => (c.init.headers as Record<string, string>)['Idempotency-Key']);
    expect(keys[0]).toMatch(/.{8,}/);
    expect(keys[1]).toBe('fixed-key');
  });

  it('resolves undefined on 204', async () => {
    vi.stubGlobal('fetch', respond(204));
    await expect(api('/x', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('throws ApiError with message, code and retry-after', async () => {
    vi.stubGlobal('fetch', respond(429, { message: 'Slow down', errorCode: 'rate_limited' }, { 'retry-after': '30' }));
    const err = await api('/x').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 429, message: 'Slow down', errorCode: 'rate_limited', retryAfter: 30 });
  });

  it('joins validation messages', async () => {
    vi.stubGlobal('fetch', respond(400, { message: ['a is required', 'b is too long'] }));
    await expect(api('/x')).rejects.toThrow('a is required; b is too long');
  });

  it('maps network failures to status 0', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    const err = (await api('/x').catch((e: unknown) => e)) as ApiError;
    expect(err.isNetwork).toBe(true);
  });

  it('reports an ended session once', async () => {
    const ended = vi.fn();
    configureApi({ onSessionEnded: ended });
    vi.stubGlobal('fetch', respond(401, { message: 'Your session has ended.', errorCode: 'session_ended' }));
    await expect(api('/me')).rejects.toMatchObject({ isAuth: true });
    expect(ended).toHaveBeenCalledOnce();
    vi.stubGlobal('fetch', respond(401, { message: 'Sign in' }));
    await expect(api('/me')).rejects.toBeInstanceOf(ApiError);
    expect(ended).toHaveBeenCalledOnce();
  });
});

describe('silent refresh', () => {
  const json = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  it('refreshes once for parallel 401s and retries each request', async () => {
    vi.stubGlobal('document', { cookie: 'uc_in=1' });
    let fresh = false;
    let refreshes = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        calls.push({ url, init: {} });
        if (url === '/api/auth/refresh') {
          refreshes++;
          await new Promise((r) => setTimeout(r, 5));
          fresh = true;
          return new Response(null, { status: 204 });
        }
        return fresh ? json(200, { url }) : json(401, { message: 'Unauthorized' });
      }),
    );
    const out = await Promise.all([api('/me'), api('/sync'), api('/bookmarks')]);
    expect(out).toEqual([{ url: '/api/proxy/me' }, { url: '/api/proxy/sync' }, { url: '/api/proxy/bookmarks' }]);
    expect(refreshes).toBe(1);
  });

  it('ends the session only when the refresh is refused', async () => {
    vi.stubGlobal('document', { cookie: 'uc_in=1' });
    const ended = vi.fn();
    configureApi({ onSessionEnded: ended });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url === '/api/auth/refresh' ? json(503, {}) : json(401, { message: 'Unauthorized' }))));
    await expect(api('/me')).rejects.toMatchObject({ status: 401 });
    expect(ended).not.toHaveBeenCalled();
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url === '/api/auth/refresh' ? json(401, { errorCode: 'session_ended' }) : json(401, { message: 'Unauthorized' }))));
    await expect(api('/me')).rejects.toMatchObject({ errorCode: 'session_ended' });
    expect(ended).toHaveBeenCalledOnce();
  });

  it('does not refresh for guests', async () => {
    vi.stubGlobal('document', { cookie: '' });
    const f = respond(401, { message: 'Sign in' });
    vi.stubGlobal('fetch', f);
    await expect(api('/me')).rejects.toMatchObject({ status: 401 });
    expect(f).toHaveBeenCalledOnce();
  });
});

describe('typed call', () => {
  it('fills path params and passes query', async () => {
    vi.stubGlobal('fetch', respond(200, { id: 'v1' }));
    await call('get', '/videos/{id}', { params: { id: 'a b' } });
    await call('get', '/videos', { query: { category: 'yoga', limit: 5 } });
    expect(calls.map((c) => c.url)).toEqual(['/api/proxy/videos/a%20b', '/api/proxy/videos?category=yoga&limit=5']);
    expect(calls[0]!.init.method).toBe('GET');
  });

  it('types queries and bodies from the OpenAPI document', () => {
    expectTypeOf<QueryOf<'/videos', 'get'>>().toHaveProperty('category');
    expectTypeOf<BodyOf<'/upasona/logs', 'post'>>().not.toBeNever();
  });

  it('rejects unknown paths and wrong methods at compile time', () => {
    const never = () => {
      // @ts-expect-error not an API path
      void call('get', '/no-such-route');
      // @ts-expect-error /videos has no POST
      void call('post', '/videos');
      // @ts-expect-error category is an enum
      void call('get', '/videos', { query: { category: 'astrology' } });
    };
    expect(typeof never).toBe('function');
  });

  it('requires every path param', () => {
    expect(() => fillPath('/a/{id}/b/{x}', { id: 1 })).toThrow('"x"');
  });
});

describe('pagination', () => {
  it('flattens pages without duplicates', () => {
    expect(flattenPages([{ items: [{ id: 1 }, { id: 2 }], nextCursor: 'c' }, { items: [{ id: 2 }, { id: 3 }], nextCursor: null }])).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }]);
    expect(nextCursor({ items: [], nextCursor: null })).toBeUndefined();
    expect(nextCursor({ items: [], nextCursor: 'abc' })).toBe('abc');
  });

  it('collects pages up to a limit', async () => {
    const fetchPage = vi.fn(async (c?: string) => ({ items: [Number(c ?? 0)], nextCursor: String(Number(c ?? 0) + 1) }));
    await expect(collectPages(fetchPage, 3)).resolves.toEqual([0, 1, 2]);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });
});
