import { describe, expect, it } from 'vitest';
import { hasSessionFlag, isEmail, isEmailOtpBody, maskDestination, safeNext, socialProviders } from './auth';

describe('auth helpers', () => {
  it('reads the signed-in flag cookie', () => {
    expect(hasSessionFlag('a=1; uc_in=1; b=2')).toBe(true);
    expect(hasSessionFlag('uc_in=1')).toBe(true);
    expect(hasSessionFlag('xuc_in=1')).toBe(false);
    expect(hasSessionFlag('uc_in=10')).toBe(false);
    expect(hasSessionFlag('')).toBe(false);
  });

  it('only allows relative destinations', () => {
    expect(safeNext('/scripture/gita?x=1')).toBe('/scripture/gita?x=1');
    expect(safeNext('https://evil.example')).toBe('/');
    expect(safeNext('//evil.example')).toBe('/');
    expect(safeNext('/\\evil.example')).toBe('/');
    expect(safeNext('/login?next=/x')).toBe('/');
    expect(safeNext(null, '/profile')).toBe('/profile');
  });

  it('validates email', () => {
    expect(isEmail(' a@b.co ')).toBe(true);
    expect(isEmail('a@b')).toBe(false);
  });

  it('accepts only email one-time-code requests', () => {
    expect(isEmailOtpBody({ channel: 'email', destination: 'a@b.co' })).toBe(true);
    expect(isEmailOtpBody({ channel: 'sms', destination: '+8801712345678' })).toBe(false);
    expect(isEmailOtpBody({ channel: 'email', destination: '+8801712345678' })).toBe(false);
    expect(isEmailOtpBody({ destination: 'a@b.co' })).toBe(false);
    expect(isEmailOtpBody(null)).toBe(false);
  });

  it('hides Google/Apple sign-in unless configured', () => {
    expect(socialProviders({})).toEqual({ google: null, apple: null });
    expect(socialProviders({ google: '', apple: '   ' })).toEqual({ google: null, apple: null });
    expect(socialProviders({ google: ' g.apps ', apple: 'com.x' })).toEqual({ google: 'g.apps', apple: 'com.x' });
  });

  it('masks destinations', () => {
    expect(maskDestination('devotee@example.com')).toBe('de•••••@example.com');
    expect(maskDestination('ab@x.org')).toBe('ab•@x.org');
  });
});
