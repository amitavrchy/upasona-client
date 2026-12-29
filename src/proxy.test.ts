import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetRefreshCache } from '@/lib/refresh';
import { proxy } from './proxy';

let refreshCalls: string[];
let refreshReply: () => Response;

beforeEach(() => {
  resetRefreshCache();
  refreshCalls = [];
  refreshReply = () => Response.json({ accessToken: 'a2', refreshToken: 'r2', expiresIn: 900 });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      refreshCalls.push(JSON.parse(String(init.body)).refreshToken);
      expect(url).toBe('http://localhost:3000/auth/refresh');
      return refreshReply();
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const visit = (path: string, cookie = '') => proxy(new NextRequest(`http://web${path}`, { headers: cookie ? { cookie } : {} }));
const setCookies = (res: Response) => res.headers.getSetCookie();

describe('proxy (sign-in gate)', () => {
  it('sends visitors without a session to /login', async () => {
    const res = await visit('/today');
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://web/login?next=%2Ftoday');
    expect(refreshCalls).toHaveLength(0);
    expect((await visit('/login')).status).toBe(200);
  });

  it('passes through when the access cookie is still valid', async () => {
    const res = await visit('/today', 'uc_at=a1; uc_rt=r1; uc_in=1');
    expect(res.status).toBe(200);
    expect(refreshCalls).toHaveLength(0);
  });

  it('silently refreshes a lapsed access cookie and renews the cookies for a year', async () => {
    const res = await visit('/today', 'uc_rt=r1; uc_in=1');
    expect(res.status).toBe(200);
    expect(refreshCalls).toEqual(['r1']);
    const cookies = setCookies(res);
    expect(cookies.find((c) => c.startsWith('uc_rt=r2'))).toMatch(/Max-Age=31536000/);
    expect(cookies.find((c) => c.startsWith('uc_in=1'))).toMatch(/Max-Age=31536000/);
    expect(cookies.find((c) => c.startsWith('uc_at=a2'))).toMatch(/Max-Age=870/);
    expect(cookies.find((c) => c.startsWith('uc_rt='))).toMatch(/HttpOnly/i);
    // The page being rendered sees the new tokens too.
    expect(res.headers.get('x-middleware-request-cookie')?.split('; ').sort()).toEqual(['uc_at=a2', 'uc_in=1', 'uc_rt=r2']);
  });

  it('sends a signed-in visitor on from /login after refreshing', async () => {
    const res = await visit('/login?next=%2Fpanjika', 'uc_rt=r1; uc_in=1');
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://web/panjika');
    expect(setCookies(res).some((c) => c.startsWith('uc_rt=r2'))).toBe(true);
  });

  it('redirects to /login and clears cookies only when the API refuses the refresh', async () => {
    refreshReply = () => new Response(null, { status: 401 });
    const res = await visit('/today', 'uc_rt=bad; uc_in=1');
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://web/login?next=%2Ftoday');
    expect(setCookies(res).filter((c) => /Expires=Thu, 01 Jan 1970/.test(c)).map((c) => c.split('=')[0]).sort()).toEqual(['uc_at', 'uc_in', 'uc_rt']);

    resetRefreshCache();
    refreshReply = () => new Response(null, { status: 403 });
    expect((await visit('/today', 'uc_rt=bad2')).status).toBe(307);
  });

  it('keeps the session when the API cannot be reached', async () => {
    refreshReply = () => new Response(null, { status: 503 });
    const res = await visit('/today', 'uc_rt=r1; uc_in=1');
    expect(res.status).toBe(200);
    expect(setCookies(res)).toHaveLength(0);
  });

  it('leaves sign-in and sign-out handlers to manage cookies themselves', async () => {
    const res = await visit('/api/auth/logout', 'uc_rt=r1; uc_in=1');
    expect(res.status).toBe(200);
    expect(refreshCalls).toHaveLength(0);
  });

  it('refreshes once for parallel requests', async () => {
    const out = await Promise.all([visit('/today', 'uc_rt=r1'), visit('/api/proxy/me', 'uc_rt=r1'), visit('/api/proxy/sync', 'uc_rt=r1')]);
    expect(out.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(refreshCalls).toEqual(['r1']);
  });
});
