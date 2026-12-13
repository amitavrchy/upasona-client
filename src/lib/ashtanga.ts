// Ashtanga (F3): API shapes and pure helpers (unit-tested).
import type { LocalizedText } from './i18n';

export const LIMBS = ['yama', 'niyama', 'asana', 'pranayama', 'pratyahara', 'dharana', 'dhyana', 'samadhi'] as const;
export type Limb = (typeof LIMBS)[number];
export type TimerLimb = 'asana' | 'pratyahara' | 'dharana' | 'dhyana';
export type Practice = 'checklist' | 'duration' | 'auto' | 'timer' | 'reflection';

type L = Partial<LocalizedText>;
export type LimbItem = { id: string; limb: Limb; key: string; name: L; description: L | null };
export type Prompt = { id: string; limb: Limb; text: L };
export type LimbInfo = { limb: Limb; practice: Practice; id: string; name: L; sanskrit: string; summary: L | null; description: L | null; items: LimbItem[]; prompts: Prompt[]; attribution?: string | null; license?: string | null };
export type Targets = { asanaMinutes: number; pranayamaMinutes: number; pratyaharaMinutes: number; dharanaMinutes: number; dhyanaMinutes: number };
export type LimbsResponse = { targets: Targets; limbs: LimbInfo[] };

export type Day = {
  id: string | null;
  date: string;
  yama: string[];
  niyama: string[];
  asanaMinutes: number;
  pratyaharaSeconds: number;
  dharanaSeconds: number;
  dhyanaSeconds: number;
  samadhiReflected: boolean;
  pranayamaMinutes: number;
  clientUpdatedAt: string | null;
};
export type DayPatch = Partial<Pick<Day, 'yama' | 'niyama' | 'asanaMinutes' | 'pratyaharaSeconds' | 'dharanaSeconds' | 'dhyanaSeconds' | 'samadhiReflected'>>;

export type Score = { limb: Limb; value: number; target: number; unit: 'items' | 'minutes' | 'days'; score: number };
export type Radar = { period: 'week' | 'month'; from: string; to: string; scores: Score[]; previous: { from: string; to: string; scores: Score[] } | null };
export type Counters = { today: string; overallStreak: { current: number; longest: number }; limbs: { limb: Limb; today: number; daysPractised: number; totalMinutes: number | null; streak: number }[] };
export type JournalEntry = { id: string; date: string; limb: Limb | null; promptId: string | null; title: string | null; body: string; mood: string | null; createdAt?: string; updatedAt?: string };

/** Today's amount for a limb in display units (items, minutes, or 0/1). */
export function todayValue(day: Day, limb: Limb): number {
  switch (limb) {
    case 'yama':
    case 'niyama':
      return day[limb].length;
    case 'asana':
      return day.asanaMinutes;
    case 'pranayama':
      return day.pranayamaMinutes;
    case 'samadhi':
      return day.samadhiReflected ? 1 : 0;
    default:
      return Math.round(day[`${limb}Seconds`] / 60);
  }
}

/** Daily target in the same units (checklists: all items; samadhi: one reflection). */
export function dailyTarget(targets: Targets, limb: Limb, itemCount = 5): number {
  if (limb === 'yama' || limb === 'niyama') return itemCount;
  if (limb === 'samadhi') return 1;
  return targets[`${limb}Minutes`];
}

export function toggle(list: string[], key: string) {
  return list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
}

/**
 * Polygon points for a radar chart: one spoke per score, clockwise from the top,
 * radius = score (0..1, clamped) × r.
 */
export function radarPoints(scores: number[], r: number, cx = 0, cy = 0): [number, number][] {
  const n = scores.length;
  return scores.map((s, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    const v = Math.max(0, Math.min(1, s)) * r;
    return [round(cx + v * Math.cos(a)), round(cy + v * Math.sin(a))];
  });
}
const round = (n: number) => Math.round(n * 100) / 100;
export const toPath = (pts: [number, number][]) => (pts.length ? `M${pts.map(([x, y]) => `${x},${y}`).join('L')}Z` : '');
