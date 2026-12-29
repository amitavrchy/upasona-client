import 'server-only';
import { cookies, headers } from 'next/headers';
import { visitorIpHeaders } from './visitor-ip';

/** Backend base URL, server-side only (the browser talks to /api/proxy). */
export const API_URL = (process.env.UPASONA_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export const COOKIE = { access: 'uc_at', refresh: 'uc_rt', signedIn: 'uc_in' } as const;

const secure = process.env.NODE_ENV === 'production';
const base = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' };
const MONTH = 60 * 60 * 24 * 30;

export type Tokens = { accessToken: string; refreshToken: string; expiresIn?: number };
export type SessionUser = { id: string; role: string; name: string | null; email: string | null; phone?: string | null };
export type SignIn = Tokens & { user: SessionUser; isNewUser?: boolean };

/**
 * Tokens live in httpOnly cookies that page scripts never see. `uc_in` is a readable
 * flag (no secret) so the UI knows to show account features before the first request.
 * SameSite=Lax so the session survives following a link into the app from another site.
 */
export async function setSession(tokens: Tokens) {
  const jar = await cookies();
  jar.set(COOKIE.access, tokens.accessToken, { ...base, maxAge: Math.max(60, (tokens.expiresIn ?? 900) - 30) });
  jar.set(COOKIE.refresh, tokens.refreshToken, { ...base, maxAge: MONTH });
  jar.set(COOKIE.signedIn, '1', { ...base, httpOnly: false, maxAge: MONTH });
}

export async function clearSession() {
  const jar = await cookies();
  for (const name of Object.values(COOKIE)) jar.delete(name);
}

/** X-Forwarded-For / X-Real-IP of the request being handled, for calls to the API. */
export async function visitorHeaders() {
  return visitorIpHeaders(await headers());
}

/** Exchange the refresh cookie for a new pair; null when the session is over. */
export async function refreshSession(): Promise<string | null> {
  const jar = await cookies();
  const refreshToken = jar.get(COOKIE.refresh)?.value;
  if (!refreshToken) return null;
  const res = await fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await visitorHeaders()) },
    body: JSON.stringify({ refreshToken }),
    cache: 'no-store',
  });
  if (!res.ok) {
    await clearSession();
    return null;
  }
  const tokens = (await res.json()) as Tokens;
  await setSession(tokens);
  return tokens.accessToken;
}

/** Forward a sign-in request to the API and open a session from its tokens. */
export async function signInWith(path: string, request: Request) {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...visitorIpHeaders(request.headers) },
    body: await request.text(),
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as SignIn & { message?: string };
  if (!res.ok) return Response.json(data, { status: res.status });
  await setSession(data);
  return Response.json({ user: data.user, isNewUser: data.isNewUser ?? false });
}
