// Baby names (F11): types and pure helpers (unit-tested).
import type { Locale, LocalizedText } from './i18n';

type L = Partial<LocalizedText> & { bn: string };
export type Gender = 'boy' | 'girl' | 'unisex';
export type Script = 'latin' | 'bn' | 'deva';
export type BabyName = {
  id: string;
  latin: string;
  bengali: string | null;
  devanagari: string | null;
  gender: Gender;
  meaning: L;
  origin: string;
  nakshatras: number[];
  rashis: number[];
  tags: string[];
  license?: string;
  attribution?: string | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
};
export type NamesMeta = {
  nakshatras: { number: number; name: L; syllables: string[]; rashis: number[] }[];
  rashis: { number: number; name: L }[];
  genders: Gender[];
  origins: string[];
};
export type Letter = { letter: string; count: number };
export type SharedList = { title: string | null; createdAt: string; names: BabyName[] };
export type NameFilters = { script: Script; letter: string; gender: '' | Gender; nakshatra: string; rashi: string; origin: string; q: string };

export const EMPTY_FILTERS: NameFilters = { script: 'latin', letter: '', gender: '', nakshatra: '', rashi: '', origin: '', q: '' };

/** The script that matches the UI language (letters strip and display name). */
export const scriptFor = (locale: Locale): Script => (locale === 'bn' ? 'bn' : locale === 'hi' ? 'deva' : 'latin');

/** API query for the filters (empty values dropped). */
export function filterQuery(f: NameFilters) {
  return {
    script: f.letter ? f.script : undefined,
    letter: f.letter || undefined,
    gender: f.gender || undefined,
    nakshatra: f.nakshatra ? Number(f.nakshatra) : undefined,
    rashi: f.rashi ? Number(f.rashi) : undefined,
    origin: f.origin || undefined,
    q: f.q.trim().length >= 2 ? f.q.trim() : undefined,
  };
}

export const activeFilterCount = (f: NameFilters) => [f.letter, f.gender, f.nakshatra, f.rashi, f.origin, f.q.trim().length >= 2 ? f.q : ''].filter(Boolean).length;

/** Name in the reader's script, with Latin as fallback. */
export function nativeName(n: Pick<BabyName, 'latin' | 'bengali' | 'devanagari'>, locale: Locale) {
  if (locale === 'bn' && n.bengali) return n.bengali;
  if (locale === 'hi' && n.devanagari) return n.devanagari;
  return n.latin;
}

/** Secondary spellings shown under the main one. */
export function otherSpellings(n: Pick<BabyName, 'latin' | 'bengali' | 'devanagari'>, locale: Locale) {
  const main = nativeName(n, locale);
  return [n.latin, n.bengali, n.devanagari].filter((x): x is string => !!x && x !== main);
}

/** Favorites as returned by the server, minus ones removed on this device, plus local-only ids to fetch. */
export function mergeFavorites<T extends { id: string }>(localIds: readonly string[], server: readonly T[]) {
  const keep = new Set(localIds);
  const have = server.filter((n) => keep.has(n.id));
  const missing = localIds.filter((id) => !have.some((n) => n.id === id));
  return { have, missing };
}
