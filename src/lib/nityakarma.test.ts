import { describe, expect, it } from 'vitest';
import { findRites, NITYAKARMA, SANDHYA } from './nityakarma';

describe('sandhya and daily mantras', () => {
  it('has the twelve steps in order', () => {
    expect(SANDHYA).toHaveLength(12);
    expect(SANDHYA[2].title).toBe('আচমন মন্ত্র');
    expect(SANDHYA[3].verses).toHaveLength(10);
    expect(SANDHYA[4].verses).toHaveLength(8);
    expect(SANDHYA[7].verses).toHaveLength(6);
    expect(SANDHYA[11].verses.at(-1)?.text).toContain('শান্তিঃ শান্তিঃ শান্তিঃ');
  });

  it('has every mantra of the source, each entry with a verse and a unique title', () => {
    expect(NITYAKARMA).toHaveLength(34);
    expect(NITYAKARMA.flatMap((r) => r.verses)).toHaveLength(77);
    expect(new Set(NITYAKARMA.map((r) => r.title)).size).toBe(34);
    for (const r of NITYAKARMA) expect(r.verses.at(-1)?.ref, r.title).toBeTruthy();
  });

  it('searches titles, mantras and meanings, whichever way য় is typed', () => {
    expect(findRites(NITYAKARMA, '')).toHaveLength(34);
    expect(findRites(NITYAKARMA, 'শয়নমন্ত্র'.replace('\u09af\u09bc', '\u09df')).map((f) => f.no)).toEqual([32]);
    expect(findRites(NITYAKARMA, 'ত্র্যম্বকং').map((f) => f.no)).toEqual([3]);
    expect(findRites(NITYAKARMA, 'zzz')).toEqual([]);
  });
});
