'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { configureApi } from '@/lib/api';
import { DEFAULT_LOCALE, detectLocale, INTL_TAG, isLocale, LOCALE_KEY, translate, type Locale, type MessageKey, type Vars } from '@/lib/i18n';

const EVENT = 'upasona-locale';

function read(): Locale {
  try {
    const saved = localStorage.getItem(LOCALE_KEY);
    if (isLocale(saved)) return saved;
  } catch {
    // Storage blocked (private mode): fall back to the browser languages.
  }
  return detectLocale(typeof navigator === 'undefined' ? undefined : navigator.languages);
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

/** Current interface language. Server render and hydration use Bangla, then the saved choice. */
export function useLocale(): Locale {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_LOCALE);
}

/** Saves the choice on this device. Signed-in users also get it saved on their profile (settings page). */
export function setLocale(locale: Locale) {
  try {
    localStorage.setItem(LOCALE_KEY, locale);
  } catch {
    // Nothing to persist to; the change still applies to this tab.
  }
  document.documentElement.lang = locale;
  window.dispatchEvent(new Event(EVENT));
}

export type T = (key: MessageKey, vars?: Vars) => string;

export function useT(): T {
  const locale = useLocale();
  return useCallback<T>((key, vars) => translate(locale, key, vars), [locale]);
}

/** Intl formatters for the current locale (dates, times, numbers). */
export function useFormat() {
  const locale = useLocale();
  const tag = INTL_TAG[locale];
  return {
    locale,
    number: (n: number) => new Intl.NumberFormat(tag).format(n),
    date: (d: Date | string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) => new Intl.DateTimeFormat(tag, opts).format(new Date(d)),
    time: (d: Date | string) => new Intl.DateTimeFormat(tag, { hour: 'numeric', minute: '2-digit' }).format(new Date(d)),
  };
}

/** Keeps <html lang> and the API's Accept-Language in step with the chosen language. */
export function LocaleSync() {
  const locale = useLocale();
  useEffect(() => {
    document.documentElement.lang = locale;
    configureApi({ locale: () => locale });
  }, [locale]);
  return null;
}
