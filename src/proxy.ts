import { NextResponse, type NextRequest } from 'next/server';
import { safeNext } from '@/lib/auth';
import { isPublicPath, loginUrl } from '@/lib/gate';
import { COOKIE, refreshTokens, sessionCookies, type Tokens } from '@/lib/refresh';
import { visitorIpHeaders } from '@/lib/visitor-ip';

/** Pass the new tokens to the page/route being rendered and save them in the browser for a year. */
function withTokens(request: NextRequest, tokens: Tokens, respond: (headers: Headers) => NextResponse) {
  const cookies = sessionCookies(tokens);
  for (const [name, value] of cookies) request.cookies.set(name, value);
  const res = respond(new Headers(request.headers));
  for (const [name, value, opts] of cookies) res.cookies.set(name, value, opts);
  return res;
}

function withoutSession(res: NextResponse) {
  for (const name of Object.values(COOKIE)) res.cookies.delete(name);
  return res;
}

/**
 * Sign-in comes first: a visitor without a session sees only login/signup (and the offline and
 * legal pages); every other page redirects to /login before anything renders. A session lasts
 * as long as its refresh cookie: when the short-lived access cookie has lapsed it is renewed
 * here, silently, and only a refresh the API refuses sends the visitor back to /login.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const refreshToken = request.cookies.get(COOKIE.refresh)?.value;
  const open = isPublicPath(pathname);
  const toLogin = () => NextResponse.redirect(new URL(loginUrl(pathname, search), request.url));
  const toNext = () => NextResponse.redirect(new URL(safeNext(request.nextUrl.searchParams.get('next')), request.url));

  if (!refreshToken) return open ? NextResponse.next() : toLogin();

  // Sign-in and sign-out handlers manage the cookies themselves.
  const needsRefresh = !request.cookies.has(COOKIE.access) && !pathname.startsWith('/api/auth/');
  if (needsRefresh) {
    const r = await refreshTokens(refreshToken, visitorIpHeaders(request.headers));
    if (r.status === 'ok') {
      if (pathname === '/login') return withTokens(request, r.tokens, () => toNext());
      return withTokens(request, r.tokens, (headers) => NextResponse.next({ request: { headers } }));
    }
    if (r.status === 'ended') {
      for (const name of Object.values(COOKIE)) request.cookies.delete(name);
      return withoutSession(open ? NextResponse.next({ request: { headers: new Headers(request.headers) } }) : toLogin());
    }
    // API unreachable: keep the session and let the page load (it retries on its own).
  }
  if (pathname === '/login') return toNext();
  return NextResponse.next();
}

export const config = {
  // Everything except build assets, the service worker, the manifest, icons and public files.
  matcher: ['/((?!_next/|__nextjs|sw\\.js|manifest\\.webmanifest|robots\\.txt|sitemap\\.xml|favicon\\.ico|icon\\.svg|apple-icon\\.png|logo\\.svg|agniveer-logo\\.jpg|icons/|.*\\.(?:png|jpe?g|svg|webp|ico|txt|js|css|woff2?|mp3|pdf)$).*)'],
};
