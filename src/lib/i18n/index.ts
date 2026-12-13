import { bn } from './bn';
import { en, type MessageKey, type Messages } from './en';
import { hi } from './hi';

export type { MessageKey, Messages };

/** Interface languages. Content may also carry Sanskrit (`sa`), shown alongside. */
export const LOCALES = ['bn', 'en', 'hi'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'bn';
export const LOCALE_KEY = 'upasona-locale';

export const LOCALE_NAMES: Record<Locale, string> = { bn: 'বাংলা', en: 'English', hi: 'हिन्दी' };
/** BCP 47 tags for Intl formatting (Bangla and Hindi digits follow the locale). */
export const INTL_TAG: Record<Locale, string> = { bn: 'bn-BD', en: 'en-IN', hi: 'hi-IN' };

export const CATALOGS: Record<Locale, Messages> = { bn, en, hi };

export function isLocale(v: unknown): v is Locale {
  return typeof v === 'string' && (LOCALES as readonly string[]).includes(v);
}

export function parseLocale(v: unknown): Locale {
  return isLocale(v) ? v : DEFAULT_LOCALE;
}

/**
 * First-visit choice: Bangla or Hindi when the browser prefers it, otherwise Bangla.
 * English is only used when picked, since many Bangla readers run English browsers.
 */
export function detectLocale(languages: readonly string[] | undefined): Locale {
  for (const l of languages ?? []) {
    const tag = l.toLowerCase().slice(0, 2);
    if (tag === 'bn' || tag === 'hi') return tag;
  }
  return DEFAULT_LOCALE;
}

export type Vars = Record<string, string | number>;

export function interpolate(text: string, vars?: Vars) {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** `{n}` numbers are written in the locale's digits. */
export function translate(locale: Locale, key: MessageKey, vars?: Vars) {
  const text = CATALOGS[locale][key] ?? en[key] ?? key;
  if (!vars) return text;
  const nf = new Intl.NumberFormat(INTL_TAG[locale]);
  const out: Vars = {};
  for (const [k, v] of Object.entries(vars)) out[k] = typeof v === 'number' ? nf.format(v) : v;
  return interpolate(text, out);
}

export type LocalizedText = { bn: string; en?: string | null; hi?: string | null; sa?: string | null };

/**
 * Best translation of a content field: the requested locale, then Bangla (always present),
 * English, Hindi, Sanskrit. Hindi readers get English before Bangla: few read Bengali script.
 */
export function pick(text: Partial<LocalizedText> | null | undefined, locale: Locale): string {
  if (!text) return '';
  if (locale === 'hi') return text.hi || text.en || text.bn || text.sa || '';
  return text[locale] || text.bn || text.en || text.hi || text.sa || '';
}

/** Runs before the first paint (inline in <head>) so `<html lang>` matches the saved choice. */
export const LOCALE_SCRIPT = `(function(){try{var l=localStorage.getItem('${LOCALE_KEY}');if(!l){var n=navigator.languages||[navigator.language];for(var i=0;i<n.length;i++){var t=(n[i]||'').slice(0,2).toLowerCase();if(t==='bn'||t==='hi'){l=t;break}}}if(l!=='bn'&&l!=='en'&&l!=='hi')l='bn';document.documentElement.lang=l}catch(e){}})()`;
