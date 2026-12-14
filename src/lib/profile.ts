// Pure helpers for the profile and settings screens (unit-tested).
import type { TextSize } from './display';

/** Server notification categories (NOTIFICATION_CATEGORIES in the API). Missing keys mean "on". */
export const NOTIFICATION_CATEGORIES = [
  'upasona',
  'upasona_pre_reminder',
  'missed_nudge',
  'daily_mantra',
  'study_reminder',
  'sanskrit',
  'quiz',
  'festival',
  'community',
  'pandit_booking',
  'donation',
  'donation_appeal',
  'membership',
  'campaign',
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export type NotificationPrefs = {
  pushEnabled: boolean;
  emailEnabled: boolean;
  categories: Partial<Record<NotificationCategory, boolean>>;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  windows: { start: string; end: string }[];
  dailyMantraTime: string | null;
  studyReminderTime: string | null;
  maxPerDay: number;
};

export type Region = { id: string; code: string; name: Record<string, string | undefined>; country: string; timezone: string; isDefault: boolean; active: boolean };
export type DataExport = { id: string; status: 'pending' | 'ready' | 'failed' | string; createdAt: string; completedAt: string | null; downloadUrl: string | null };

/** "07:00:00" → "07:00"; empty/invalid → null. */
export function toHHMM(v: string | null | undefined): string | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)/.exec(v ?? '');
  return m ? `${m[1]}:${m[2]}` : null;
}

export const categoryOn = (prefs: Pick<NotificationPrefs, 'categories'>, c: NotificationCategory) => prefs.categories[c] !== false;

/** Body for PUT /notifications/prefs: times trimmed to HH:MM, half-filled quiet hours dropped, max clamped. */
export function prefsPayload(p: NotificationPrefs) {
  const qs = toHHMM(p.quietHoursStart);
  const qe = toHHMM(p.quietHoursEnd);
  const quiet = qs && qe ? { quietHoursStart: qs, quietHoursEnd: qe } : { quietHoursStart: null, quietHoursEnd: null };
  return {
    pushEnabled: p.pushEnabled,
    emailEnabled: p.emailEnabled,
    categories: Object.fromEntries(NOTIFICATION_CATEGORIES.map((c) => [c, categoryOn(p, c)])),
    ...quiet,
    windows: p.windows
      .map((w) => ({ start: toHHMM(w.start), end: toHHMM(w.end) }))
      .filter((w): w is { start: string; end: string } => !!w.start && !!w.end && w.start !== w.end)
      .slice(0, 6),
    dailyMantraTime: toHHMM(p.dailyMantraTime),
    studyReminderTime: toHHMM(p.studyReminderTime),
    maxPerDay: Math.min(30, Math.max(1, Math.round(p.maxPerDay || 1))),
  };
}

/** Server font scale ↔ local text size. */
const SCALE: Record<TextSize, number> = { sm: 0.9, md: 1, lg: 1.15, xl: 1.3 };
export const fontScaleOf = (s: TextSize) => SCALE[s];
export function textSizeOf(scale: number | null | undefined): TextSize {
  if (!scale) return 'md';
  let best: TextSize = 'md';
  for (const [k, v] of Object.entries(SCALE) as [TextSize, number][]) if (Math.abs(v - scale) < Math.abs(SCALE[best] - scale)) best = k;
  return best;
}

/** The word the user types to confirm deleting the account (always Latin "DELETE", trimmed, case-insensitive). */
export const DELETE_WORD = 'DELETE';
export const deleteConfirmed = (typed: string) => typed.trim().toUpperCase() === DELETE_WORD;

/** IANA zones for the picker; falls back to a short list on old browsers. Keeps `current` in the list. */
export function timeZones(current?: string | null): string[] {
  let zones: string[] = [];
  try {
    zones = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];
  } catch {
    zones = [];
  }
  if (!zones.length) zones = ['Asia/Dhaka', 'Asia/Kolkata', 'Asia/Kathmandu', 'Europe/London', 'America/New_York', 'America/Toronto', 'Australia/Sydney', 'UTC'];
  if (current && !zones.includes(current)) zones = [current, ...zones];
  return zones;
}

export const deviceTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
};
