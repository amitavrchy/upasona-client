// Who may open a path without an account: only sign-in and what it needs. Pure; unit-tested.

/** Pages a signed-out visitor may open: login/signup, the offline page and legal pages. */
const PUBLIC_PAGES = ['/login', '/offline', '/privacy', '/terms'];
/** Sign-in handlers and the BFF (the API itself decides what guests may read). */
const PUBLIC_PREFIXES = ['/api/'];
/** Links people share with anyone: certificate verification and a shared baby-name list. */
const SHARED_PREFIXES = ['/certificates/', '/names/shared/'];

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

export const isPublicPath = (path: string) =>
  PUBLIC_PAGES.some((p) => under(path, p)) || PUBLIC_PREFIXES.some((p) => path.startsWith(p)) || SHARED_PREFIXES.some((p) => path.startsWith(p) && path.length > p.length);

/** Where a signed-out visitor is sent, remembering what they asked for. */
export function loginUrl(path: string, search = '') {
  if (path === '/' && !search) return '/login';
  return `/login?next=${encodeURIComponent(`${path}${search}`)}`;
}
