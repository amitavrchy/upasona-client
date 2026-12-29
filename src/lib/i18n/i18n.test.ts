import { describe, expect, it } from 'vitest';
import { bn } from './bn';
import { en } from './en';
import { hi } from './hi';
import { CATALOGS, detectLocale, interpolate, parseLocale, pick, translate } from './index';

const keys = Object.keys(en).sort();
const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('catalogs', () => {
  it.each([['bn', bn], ['hi', hi]] as const)('%s covers every English key with the same placeholders', (_, cat) => {
    expect(Object.keys(cat).sort()).toEqual(keys);
    for (const k of keys) expect(vars(cat[k as keyof typeof cat]), k).toEqual(vars(en[k as keyof typeof en]));
  });

  it('has no empty strings', () => {
    for (const cat of Object.values(CATALOGS)) for (const [k, v] of Object.entries(cat)) expect(v.trim(), k).not.toBe('');
  });

  it('writes Hindi in Devanagari and Bangla in Bengali script', () => {
    const letters = (s: string) => /\p{L}/u.test(s.replace(/\{\w+\}|XP|DELETE|Google|Apple|Daily Vedic Life/g, ''));
    for (const k of keys) {
      const h = hi[k as keyof typeof hi];
      const b = bn[k as keyof typeof bn];
      // Bangladesh Agniveer has no Hindi tagline, so Hindi shows the Bangla original.
      if (letters(h) && k !== 'org.tagline') expect(h, k).toMatch(/\p{Script=Devanagari}/u);
      if (letters(b)) expect(b, k).toMatch(/\p{Script=Bengali}/u);
    }
  });
});

describe('locale helpers', () => {
  it('defaults to Bangla', () => {
    expect(parseLocale('fr')).toBe('bn');
    expect(parseLocale('hi')).toBe('hi');
    expect(detectLocale(['en-US', 'hi-IN'])).toBe('hi');
    expect(detectLocale(['en-GB'])).toBe('bn');
    expect(detectLocale(undefined)).toBe('bn');
  });

  it('interpolates with locale digits', () => {
    expect(translate('en', 'common.minutes', { n: 12 })).toBe('12 min');
    expect(translate('bn', 'common.minutes', { n: 12 })).toBe('১২ মিনিট');
    expect(translate('hi', 'quiz.result', { correct: 3, total: 5 })).toBe('5 में से 3 सही');
    expect(interpolate('{a} {b}', { a: 1 })).toBe('1 {b}');
  });

  it('picks content in the best available language', () => {
    expect(pick({ bn: 'ক', en: 'A', hi: 'क' }, 'hi')).toBe('क');
    expect(pick({ bn: 'ক', en: 'A' }, 'hi')).toBe('A');
    expect(pick({ bn: 'ক' }, 'hi')).toBe('ক');
    expect(pick({ bn: 'ক', en: 'A' }, 'en')).toBe('A');
    expect(pick({ bn: '', en: 'A' }, 'bn')).toBe('A');
    expect(pick(null, 'en')).toBe('');
  });
});
