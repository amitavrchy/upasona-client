// Daily mantra/motivation (F6): pure helpers (unit-tested).
import { pick, type Locale, type LocalizedText } from './i18n';

type L = Partial<LocalizedText>;
export type DayEntry = { date: string; mantra: { sanskrit: string; transliteration: L | null; meaning: L | null } | null; motivation: { body: L; author: string | null } | null };

/** The device's local calendar date as yyyy-mm-dd. */
export function localToday(now = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** The widget feed's entry for a date, if it covers it. */
export const entryFor = <T extends { date: string }>(days: T[] | undefined, date: string) => days?.find((d) => d.date === date) ?? null;

/** Plain text for sharing/copying the day's mantra and thought. */
export function shareText(day: DayEntry, locale: Locale, footer: string) {
  const out: string[] = [];
  if (day.mantra) {
    out.push(day.mantra.sanskrit);
    if (day.mantra.transliteration) out.push(pick(day.mantra.transliteration, locale));
    if (day.mantra.meaning) out.push(pick(day.mantra.meaning, locale));
  }
  if (day.motivation) out.push('', `${pick(day.motivation.body, locale)}${day.motivation.author ? ` — ${day.motivation.author}` : ''}`);
  out.push('', footer);
  return out.join('\n').trim();
}
