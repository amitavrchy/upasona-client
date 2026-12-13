import { describe, expect, it } from 'vitest';
import { activeFilterCount, EMPTY_FILTERS, filterQuery, mergeFavorites, nativeName, otherSpellings, scriptFor } from './names';

const n = { latin: 'Aarav', bengali: 'আরভ', devanagari: 'आरव' };

describe('names helpers', () => {
  it('builds queries from filters', () => {
    expect(filterQuery(EMPTY_FILTERS)).toEqual({ script: undefined, letter: undefined, gender: undefined, nakshatra: undefined, rashi: undefined, origin: undefined, q: undefined });
    expect(filterQuery({ ...EMPTY_FILTERS, script: 'bn', letter: 'অ', gender: 'boy', nakshatra: '3', q: ' a ' })).toMatchObject({ script: 'bn', letter: 'অ', gender: 'boy', nakshatra: 3, q: undefined });
    expect(activeFilterCount({ ...EMPTY_FILTERS, gender: 'girl', q: 'ma' })).toBe(2);
  });
  it('picks script and spellings by language', () => {
    expect(scriptFor('bn')).toBe('bn');
    expect(scriptFor('hi')).toBe('deva');
    expect(nativeName(n, 'bn')).toBe('আরভ');
    expect(nativeName({ ...n, devanagari: null }, 'hi')).toBe('Aarav');
    expect(otherSpellings(n, 'en')).toEqual(['আরভ', 'आरव']);
  });
  it('merges local and server favorites', () => {
    const r = mergeFavorites(['a', 'c'], [{ id: 'a' }, { id: 'b' }]);
    expect(r.have).toEqual([{ id: 'a' }]);
    expect(r.missing).toEqual(['c']);
  });
});
