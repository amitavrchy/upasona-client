'use client';

import { TEXT_SIZES, THEME_PREFS, type TextSize, type ThemePref } from '@/lib/display';
import { setTextSize, setThemePref, useTextSize, useThemePref } from './display-prefs';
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
export function ThemeChoice({ onChange }: { onChange?: (p: ThemePref) => void }) {
  const pref = useThemePref();
  const t = useT();
  return (
    <fieldset className="segmented" aria-label={t('profile.theme')}>
      {THEME_PREFS.map((p) => (
        <label key={p} className="segmented-item">
          <input type="radio" name="theme" value={p} checked={pref === p} onChange={() => (setThemePref(p), onChange?.(p))} />
          <span>{t(`profile.theme.${p}`)}</span>
        </label>
      ))}
    </fieldset>
  );
}

const SIZE_PX: Record<TextSize, number> = { sm: 13, md: 15, lg: 18, xl: 21 };

/** Radio group for the reading text size (sample glyphs; the name is read out). */
export function TextSizeChoice({ onChange }: { onChange?: (s: TextSize) => void }) {
  const size = useTextSize();
  const t = useT();
  return (
    <fieldset className="segmented" aria-label={t('profile.fontSize')}>
      {TEXT_SIZES.map((s) => (
        <label key={s} className="segmented-item">
          <input type="radio" name="text-size" value={s} checked={size === s} onChange={() => (setTextSize(s), onChange?.(s))} />
          <span title={t(`profile.textSize.${s}`)} style={{ minWidth: 44, textAlign: 'center', fontSize: SIZE_PX[s], lineHeight: '24px' }}>
            <span aria-hidden="true" style={{ padding: 0, fontSize: 'inherit' }}>
              অA
            </span>
            <span className="sr-only">{t(`profile.textSize.${s}`)}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
