// Client-side auth helpers (pure; unit-tested). Tokens never reach page scripts: the BFF keeps
// them in httpOnly cookies and sets a readable `uc_in=1` flag while a session exists.

export const SIGNED_IN_FLAG = 'uc_in';

export function hasSessionFlag(cookie: string | undefined | null) {
  return new RegExp(`(?:^|;\\s*)${SIGNED_IN_FLAG}=1(?:;|$)`).test(cookie ?? '');
}

/** Only same-site relative paths are allowed as a post-login destination. */
export function safeNext(next: string | null | undefined, fallback = '/') {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\') || next.startsWith('/login')) return fallback;
  return next;
}

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

/** Sign-in is by email code only (no SMS provider); a request for any other channel is refused. */
export function isEmailOtpBody(body: unknown): boolean {
  const b = body as { channel?: unknown; destination?: unknown } | null;
  return !!b && b.channel === 'email' && typeof b.destination === 'string' && isEmail(b.destination);
}

export type SocialProviders = { google: string | null; apple: string | null };
/**
 * Google/Apple sign-in show only when explicitly configured with a client ID (blank or
 * whitespace counts as not configured), so production without them offers email only.
 */
export function socialProviders(env: { google?: string; apple?: string }): SocialProviders {
  const id = (v?: string) => (v && v.trim() ? v.trim() : null);
  return { google: id(env.google), apple: id(env.apple) };
}

/** Mask an email for "code sent to …" without echoing the full address. */
export function maskDestination(dest: string) {
  const at = dest.lastIndexOf('@');
  if (at < 0) return '•••';
  const user = dest.slice(0, at);
  return `${user.slice(0, 2)}${'•'.repeat(Math.max(1, user.length - 2))}${dest.slice(at)}`;
}
