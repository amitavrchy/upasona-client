'use client';

import { LOCALE_NAMES, LOCALES } from '@/lib/i18n';
import { setLocale, useLocale, useT } from './locale-provider';

/** Compact select for the sign-in page and top bars. */
export function LanguageSelect() {
  const locale = useLocale();
  const t = useT();
  return (
    <label>
      <span className="sr-only">{t('profile.language')}</span>
      <select className="select" style={{ minHeight: 40, width: 'auto', paddingBlock: 6 }} value={locale} onChange={(e) => setLocale(e.target.value as typeof locale)}>
        {LOCALES.map((l) => (
          <option key={l} value={l} lang={l}>
            {LOCALE_NAMES[l]}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Radio group for settings. */
export function LanguageChoice({ onChange }: { onChange?: (l: (typeof LOCALES)[number]) => void }) {
  const locale = useLocale();
  const t = useT();
  return (
    <fieldset className="segmented" aria-label={t('profile.language')}>
      {LOCALES.map((l) => (
        <label key={l} className="segmented-item">
          <input
            type="radio"
            name="locale"
            value={l}
            checked={locale === l}
            onChange={() => {
              setLocale(l);
              onChange?.(l);
            }}
          />
          <span lang={l}>{LOCALE_NAMES[l]}</span>
        </label>
      ))}
    </fieldset>
  );
}
