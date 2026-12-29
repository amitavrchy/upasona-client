import { describe, expect, it } from 'vitest';
import { isPublicPath, loginUrl } from './gate';

describe('sign-in gate', () => {
  it('lets guests open only login, offline, legal pages, shared links and the API handlers', () => {
    for (const p of ['/login', '/offline', '/privacy', '/terms', '/api/auth/otp-request', '/api/proxy/settings', '/certificates/ABC123', '/names/shared/tok_1']) expect(isPublicPath(p), p).toBe(true);
    for (const p of ['/', '/upasona', '/profile', '/loginx', '/privacyx', '/donate/status', '/certificates', '/certificates/', '/names', '/names/shared', '/names/favorites', '/manage/payments']) expect(isPublicPath(p), p).toBe(false);
  });
  it('remembers the page asked for', () => {
    expect(loginUrl('/')).toBe('/login');
    expect(loginUrl('/panjika', '?date=2026-01-01')).toBe('/login?next=%2Fpanjika%3Fdate%3D2026-01-01');
  });
});
