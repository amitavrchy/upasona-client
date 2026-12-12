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

export type Country = { code: string; dial: string; label: string; trunk: boolean };
/** Common countries for Upasona users. The trunk 0 of national numbers is dropped for E.164. */
export const COUNTRIES: Country[] = [
  { code: 'BD', dial: '+880', label: 'বাংলাদেশ (+880)', trunk: true },
  { code: 'IN', dial: '+91', label: 'भारत (+91)', trunk: true },
  { code: 'NP', dial: '+977', label: 'नेपाल (+977)', trunk: true },
  { code: 'GB', dial: '+44', label: 'UK (+44)', trunk: true },
  { code: 'US', dial: '+1', label: 'US / Canada (+1)', trunk: false },
  { code: 'AE', dial: '+971', label: 'UAE (+971)', trunk: true },
  { code: 'AU', dial: '+61', label: 'Australia (+61)', trunk: true },
  { code: 'MY', dial: '+60', label: 'Malaysia (+60)', trunk: true },
  { code: 'SG', dial: '+65', label: 'Singapore (+65)', trunk: false },
];

/**
 * National or international input → E.164 (`+8801712345678`), or null when it cannot be valid.
 * Accepts spaces, dashes, brackets, Bangla/Devanagari digits and a leading 00.
 */
export function toE164(input: string, dial: string): string | null {
  const ascii = input.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6)).replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));
  let s = ascii.replace(/[\s\-().]/g, '');
  if (s.startsWith('00')) s = `+${s.slice(2)}`;
  if (!s.startsWith('+')) {
    const country = COUNTRIES.find((c) => c.dial === dial);
    if (country?.trunk !== false) s = s.replace(/^0+/, '');
    s = `${dial}${s}`;
  }
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}

/** Mask a destination for "code sent to …" without echoing the full address. */
export function maskDestination(dest: string) {
  if (dest.includes('@')) {
    const [user, domain] = dest.split('@');
    return `${user!.slice(0, 2)}${'•'.repeat(Math.max(1, user!.length - 2))}@${domain}`;
  }
  return `${dest.slice(0, 4)}${'•'.repeat(Math.max(1, dest.length - 7))}${dest.slice(-3)}`;
}
