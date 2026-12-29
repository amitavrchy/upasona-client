// Daily conduct tracker (/me/conduct): types and pure helpers (unit-tested).
import type { LocalizedText } from './i18n';
import { addDays } from './upasona';

type L = Partial<LocalizedText>;
export type TimeOfDay = 'morning' | 'day' | 'evening' | 'any';
export type ConductItem = { key: string; name: L; groupName?: L | null; description?: L | null; icon?: string | null; timeOfDay?: TimeOfDay | null };
export type ConductOutcome = { month: string; daysCounted: number; percent: number; fullDays: number; activeDays: number; perItem: Record<string, number>; today?: { done: number; total: number } };
export type ConductMonth = { today: string; items: ConductItem[]; days: { date: string; done: string[] }[]; summary: ConductOutcome };
export type ConductSummary = {
  today: string;
  items: ConductItem[];
  todayDone: string[];
  month: ConductOutcome;
  last7: { date: string; done: number; total: number }[];
  streak: { current: number; longest: number };
};

export const TIMES: TimeOfDay[] = ['morning', 'day', 'evening', 'any'];

/** A day may be filled in from today back 62 days (the server's rule). */
export function editable(date: string, today: string) {
  if (date > today) return false;
  return (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000 <= 62;
}

export const monthOf = (date: string) => date.slice(0, 7);

export function shiftMonth(month: string, by: number) {
  const d = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

/** Weeks of a month for a Sunday-first calendar; blanks are null. */
export function monthGrid(month: string): (string | null)[][] {
  const first = `${month}-01`;
  const lead = new Date(`${first}T00:00:00Z`).getUTCDay();
  const days: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = first; monthOf(d) === month; d = addDays(d, 1)) days.push(d);
  while (days.length % 7) days.push(null);
  return Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7));
}

/** Items grouped by time of day, in day order, empty groups left out. */
export function groupByTime(items: ConductItem[]) {
  return TIMES.map((time) => ({ time, items: items.filter((i) => (i.timeOfDay ?? 'any') === time) })).filter((g) => g.items.length);
}

/** How much of a day was done, as a shade step 0..3 (none, some, most, all). */
export function shade(done: number, total: number) {
  if (!total || !done) return 0;
  const r = done / total;
  return r >= 1 ? 3 : r >= 0.5 ? 2 : 1;
}

/** Ticks of a day counted against the current item list only. */
export const countDone = (done: readonly string[], items: ConductItem[]) => done.filter((k) => items.some((i) => i.key === k)).length;

export function toggle(done: readonly string[], key: string) {
  return done.includes(key) ? done.filter((k) => k !== key) : [...done, key];
}
