import { NextResponse, type NextRequest } from 'next/server';
import { safeNext } from '@/lib/auth';
import { isPublicPath, loginUrl } from '@/lib/gate';

const REFRESH_COOKIE = 'uc_rt';

/**
 * Sign-in comes first: a visitor without a session sees only login/signup (and the offline and
 * legal pages); every other page redirects to /login before anything renders.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = request.cookies.has(REFRESH_COOKIE);
  if (pathname === '/login' && signedIn) {
    return NextResponse.redirect(new URL(safeNext(request.nextUrl.searchParams.get('next')), request.url));
  }
  if (signedIn || isPublicPath(pathname)) return NextResponse.next();
  return NextResponse.redirect(new URL(loginUrl(pathname, search), request.url));
}

export const config = {
  // Everything except build assets, the service worker, the manifest, icons and public files.
  matcher: ['/((?!_next/|__nextjs|sw\\.js|manifest\\.webmanifest|robots\\.txt|sitemap\\.xml|favicon\\.ico|icon\\.svg|apple-icon\\.png|logo\\.svg|agniveer-logo\\.jpg|icons/|.*\\.(?:png|jpe?g|svg|webp|ico|txt|js|css|woff2?|mp3|pdf)$).*)'],
};
