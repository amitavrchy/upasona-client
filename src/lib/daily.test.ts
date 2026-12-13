import { describe, expect, it } from 'vitest';
import { entryFor, localToday, shareText } from './daily';

describe('daily helpers', () => {
  it('formats the local date', () => {
    expect(localToday(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
  it('finds widget entries', () => {
    expect(entryFor([{ date: '2026-12-13' }], '2026-12-13')).toEqual({ date: '2026-12-13' });
    expect(entryFor(undefined, '2026-12-13')).toBeNull();
  });
  it('builds share text in the chosen language', () => {
    const day = { date: 'x', mantra: { sanskrit: 'ॐ', transliteration: { bn: 'ওঁ', en: 'om' }, meaning: { bn: 'অর্থ', en: 'meaning' } }, motivation: { body: { bn: 'ভাবনা', en: 'thought' }, author: 'A' } };
    expect(shareText(day, 'en', 'Upasona')).toBe('ॐ\nom\nmeaning\n\nthought — A\n\nUpasona');
    expect(shareText({ date: 'x', mantra: null, motivation: null }, 'bn', 'U')).toBe('U');
  });
});
