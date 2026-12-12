'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { parseTextSize, parseTheme, resolveTheme, TEXT_KEY, THEME_COLOR, THEME_KEY, type TextSize, type ThemePref } from '@/lib/display';

const EVENT = 'upasona-display';

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

function readKey(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage unavailable: the choice applies to this tab only.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useThemePref(): ThemePref {
  return useSyncExternalStore(subscribe, () => parseTheme(readKey(THEME_KEY)), () => 'system' as ThemePref);
}

export function useTextSize(): TextSize {
  return useSyncExternalStore(subscribe, () => parseTextSize(readKey(TEXT_KEY)), () => 'md' as TextSize);
}

export const setThemePref = (pref: ThemePref) => write(THEME_KEY, pref);
export const setTextSize = (size: TextSize) => write(TEXT_KEY, size);

function applyTheme(pref: ThemePref) {
  const resolved = resolveTheme(pref, window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme', resolved);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[resolved]);
}

/** Keeps <html data-theme / data-text> in step with the saved choice and the OS setting. */
export function DisplaySync() {
  const pref = useThemePref();
  const size = useTextSize();

  useEffect(() => {
    applyTheme(pref);
    if (pref !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [pref]);

  useEffect(() => {
    if (size === 'md') document.documentElement.removeAttribute('data-text');
    else document.documentElement.setAttribute('data-text', size);
  }, [size]);

  return null;
}
