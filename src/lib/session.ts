import 'server-only';
import { cookies, headers } from 'next/headers';
import { API_URL, COOKIE, refreshTokens, sessionCookies, type RefreshOutcome, type Tokens } from './refresh';
import { visitorIpHeaders } from './visitor-ip';

export { API_URL, COOKIE, SESSION_MAX_AGE, type Tokens } from './refresh';

export type SessionUser = { id: string; role: string; name: string | null; email: string | null; phone?: string | null };
export type SignIn = Tokens & { user: SessionUser; isNewUser?: boolean };

/**
 * Tokens live in httpOnly cookies that page scripts never see. `uc_in` is a readable
 * flag (no secret) so the UI knows to show account features before the first request.
 * The refresh token and flag last a year from the latest refresh, so a user stays signed in
 * until they sign out. SameSite=Lax so the session survives following a link into the app.
 */
export async function setSession(tokens: Tokens) {
  const jar = await cookies();
  for (const [name, value, opts] of sessionCookies(tokens)) jar.set(name, value, opts);
}

export async function clearSession() {
  const jar = await cookies();
  for (const name of Object.values(COOKIE)) jar.delete(name);
}

/** X-Forwarded-For / X-Real-IP of the request being handled, for calls to the API. */
export async function visitorHeaders() {
  return visitorIpHeaders(await headers());
}

/**
 * Exchange the refresh cookie for a new pair (shared with concurrent requests). Clears the
 * session only when the API refuses the token; an unreachable API keeps it for a later try.
 */
export async function refreshSession(): Promise<RefreshOutcome> {
  const jar = await cookies();
  const refreshToken = jar.get(COOKIE.refresh)?.value;
  if (!refreshToken) return { status: 'ended' };
  const outcome = await refreshTokens(refreshToken, await visitorHeaders());
  if (outcome.status === 'ok') await setSession(outcome.tokens);
  else if (outcome.status === 'ended') await clearSession();
  return outcome;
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
