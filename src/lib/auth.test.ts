import { describe, expect, it } from 'vitest';
import { hasSessionFlag, isEmail, maskDestination, safeNext, toE164 } from './auth';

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

  it('normalises phone numbers to E.164', () => {
    expect(toE164('01712-345678', '+880')).toBe('+8801712345678');
    expect(toE164('০১৭১২৩৪৫৬৭৮', '+880')).toBe('+8801712345678');
    expect(toE164('98765 43210', '+91')).toBe('+919876543210');
    expect(toE164('०९८७६५४३२१०', '+91')).toBe('+919876543210');
    expect(toE164('0044 7700 900123', '+880')).toBe('+447700900123');
    expect(toE164('+1 (415) 555-0100', '+880')).toBe('+14155550100');
    expect(toE164('123', '+880')).toBeNull();
  });

  it('masks destinations', () => {
    expect(maskDestination('devotee@example.com')).toBe('de•••••@example.com');
    expect(maskDestination('+8801712345678')).toBe('+880•••••••678');
  });
});
