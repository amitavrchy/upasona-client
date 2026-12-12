'use client';

import { THEME_PREFS, type ThemePref } from '@/lib/display';
import { setThemePref, useThemePref } from './display-prefs';
import { useT } from './locale-provider';

const ICON: Record<ThemePref, string> = { system: '◐', light: '☀', dark: '☾' };

/** Cycles system → light → dark. The label announces the current choice. */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const pref = useThemePref();
  const t = useT();
  const next = THEME_PREFS[(THEME_PREFS.indexOf(pref) + 1) % THEME_PREFS.length]!;
  const label = `${t('profile.theme')}: ${t(`profile.theme.${pref}`)}`;
  return (
    <button type="button" className={`icon-btn ${className}`} onClick={() => setThemePref(next)} aria-label={label} title={label}>
      <span aria-hidden="true">{ICON[pref]}</span>
    </button>
  );
}

/** Radio group for the settings page. */
export function ThemeChoice() {
  const pref = useThemePref();
  const t = useT();
  return (
    <fieldset className="segmented" aria-label={t('profile.theme')}>
      {THEME_PREFS.map((p) => (
        <label key={p} className="segmented-item">
          <input type="radio" name="theme" value={p} checked={pref === p} onChange={() => setThemePref(p)} />
          <span>{t(`profile.theme.${p}`)}</span>
        </label>
      ))}
    </fieldset>
  );
}
