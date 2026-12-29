// Refresh-token exchange shared by the proxy (middleware), route handlers and server components.
// No next/headers here so the proxy can use it with request/response cookies.

export const API_URL = (process.env.UPASONA_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export const COOKIE = { access: 'uc_at', refresh: 'uc_rt', signedIn: 'uc_in' } as const;

/** A signed-in browser stays signed in for a year; every refresh starts the year again. */
export const SESSION_MAX_AGE = 60 * 60 * 24 * 365;

export type Tokens = { accessToken: string; refreshToken: string; expiresIn?: number };
export type CookieOpts = { httpOnly: boolean; secure: boolean; sameSite: 'lax'; path: string; maxAge: number };

/** Cookie name, value and options for a token pair (all persistent, never session cookies). */
export function sessionCookies(tokens: Tokens): [string, string, CookieOpts][] {
  const base = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' };
  return [
    // The access cookie lapses just before the token does, so the next request refreshes first.
    [COOKIE.access, tokens.accessToken, { ...base, maxAge: Math.max(60, (tokens.expiresIn ?? 900) - 30) }],
    [COOKIE.refresh, tokens.refreshToken, { ...base, maxAge: SESSION_MAX_AGE }],
    [COOKIE.signedIn, '1', { ...base, httpOnly: false, maxAge: SESSION_MAX_AGE }],
  ];
}

export type RefreshOutcome =
  | { status: 'ok'; tokens: Tokens }
  /** The API refused the refresh token (expired, revoked, reused): the session is over. */
  | { status: 'ended' }
  /** API down, rate limited or offline: keep the session and try again later. */
  | { status: 'unavailable' };

const inflight = new Map<string, Promise<RefreshOutcome>>();
/** Recent results by the old refresh token, so requests that raced the rotation reuse the new pair. */
const recent = new Map<string, { at: number; outcome: RefreshOutcome }>();
const GRACE_MS = 30_000;

async function exchange(refreshToken: string, headers: Record<string, string>): Promise<RefreshOutcome> {
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
    });
    if (res.status === 400 || res.status === 401 || res.status === 403) return { status: 'ended' };
    if (!res.ok) return { status: 'unavailable' };
    const tokens = (await res.json()) as Tokens;
    if (!tokens?.accessToken || !tokens?.refreshToken) return { status: 'unavailable' };
    return { status: 'ok', tokens };
  } catch {
    return { status: 'unavailable' };
  }
}

/**
 * Exchange a refresh token once, however many requests ask at the same time. The API rotates
 * refresh tokens and treats a reused one as theft, so parallel refreshes must share one call.
 */
export function refreshTokens(refreshToken: string, headers: Record<string, string> = {}): Promise<RefreshOutcome> {
  const now = Date.now();
  for (const [k, v] of recent) if (now - v.at > GRACE_MS) recent.delete(k);
  const done = recent.get(refreshToken);
  if (done) return Promise.resolve(done.outcome);
  let p = inflight.get(refreshToken);
  if (!p) {
    p = exchange(refreshToken, headers).then((outcome) => {
      inflight.delete(refreshToken);
      if (outcome.status !== 'unavailable') recent.set(refreshToken, { at: Date.now(), outcome });
      return outcome;
    });
    inflight.set(refreshToken, p);
  }
  return p;
}

/** Test hook. */
export function resetRefreshCache() {
  inflight.clear();
  recent.clear();
}
