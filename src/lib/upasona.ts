// Daily upasona (F1): API shapes and pure helpers (unit-tested).
import type { LocalizedText } from './i18n';

export const SLOTS = ['morning', 'evening'] as const;
export type Slot = (typeof SLOTS)[number];
export const isSlot = (v: unknown): v is Slot => v === 'morning' || v === 'evening';

export type SlotState = 'completed' | 'skipped' | 'unscheduled' | 'disabled' | 'upcoming' | 'open' | 'missed';

export type UpasonaSession = {
  id: string;
  slug: string;
  slot: Slot;
  title: Partial<LocalizedText>;
  lyrics: Partial<LocalizedText> | null;
  transliteration: Partial<LocalizedText> | null;
  meaning: Partial<LocalizedText> | null;
  audioUrl: string | null;
  durationSeconds: number | null;
  license?: string | null;
  attribution?: string | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
};

export type ScheduleEntry = { time: string; startsAt: string; windowMinutes: number; sessionId: string | null; note: Partial<LocalizedText> | null };
export type UpasonaLog = { id: string; date: string; slot: Slot; status: 'completed' | 'skipped'; completedAt: string | null; durationSeconds: number; late?: boolean };

export type TodaySlot = { slot: Slot; state: SlotState; schedule: ScheduleEntry | null; alarmAt: string | null; session: UpasonaSession | null; log: UpasonaLog | null };
export type BenefitCard = { id: string; title: Partial<LocalizedText>; quote: Partial<LocalizedText> | null; body: Partial<LocalizedText> | null; reference: string | null; imageUrl: string | null };
export type Today = {
  date: string;
  region: { id: string; name: Partial<LocalizedText>; timezone: string };
  slots: TodaySlot[];
  benefitCard?: BenefitCard | null;
  nudge?: { title?: Partial<LocalizedText>; body?: Partial<LocalizedText> } | Partial<LocalizedText> | null;
};

export type Schedule = {
  region: Today['region'];
  from: string;
  to: string;
  days: ({ date: string } & Partial<Record<Slot, ScheduleEntry | null>>)[];
  sessions: Record<string, UpasonaSession>;
};

export type DayStatus = 'green' | 'yellow' | 'red' | 'skipped' | 'pending' | 'none';
export type HistoryDay = { date: string; status: DayStatus; completed: Slot[]; skipped: Slot[]; minutes: number };
export type History = { from: string; to: string; required: number; days: HistoryDay[] };
export type Bucket = { green: number; yellow: number; red: number; skipped: number; completedSessions: number; requiredSessions: number; minutes: number; completionRate: number };
export type Stats = {
  currentStreak: number;
  longestStreak: number;
  fullDayStreak: { current: number; longest: number };
  daysPracticed: number;
  totalSessions: number;
  totalMinutes: number;
  thisMonth: Bucket & { month: number };
  thisYear: Bucket;
};

export const SOUNDS = ['conch', 'bell', 'temple_bell', 'flute', 'om', 'default'] as const;
export type Sound = (typeof SOUNDS)[number];
export type SlotPrefs = { enabled: boolean; offsetMinutes: number; window: { start: string; end: string } | null; sound: Sound; preReminder: boolean; days: number[] };
export type UpasonaSettings = { morning: SlotPrefs; evening: SlotPrefs; snoozeMinutes: number; missedNudge: boolean; clientUpdatedAt?: string };

/** Guests have no /upasona/today: derive it from the public schedule (no logs). */
export function guestToday(s: Schedule, now: number): Today {
  const day = s.days[0];
  return {
    date: day?.date ?? s.from,
    region: s.region,
    slots: SLOTS.map((slot) => {
      const entry = day?.[slot] ?? null;
      let state: SlotState = 'unscheduled';
      if (entry) {
        const start = Date.parse(entry.startsAt);
        state = now < start ? 'upcoming' : now <= start + entry.windowMinutes * 60_000 ? 'open' : 'missed';
      }
      return { slot, state, schedule: entry, alarmAt: entry?.startsAt ?? null, session: entry?.sessionId ? (s.sessions[entry.sessionId] ?? null) : null, log: null };
    }),
  };
}

/** Optimistic local update after logging (the next fetch brings the server's version). */
export function withLog(today: Today, slot: Slot, log: UpasonaLog): Today {
  return { ...today, slots: today.slots.map((s) => (s.slot === slot ? { ...s, state: log.status, log } : s)) };
}

/** Sync record for the upasona_logs domain (offline-safe: one row per date and slot). */
export function logRecord(input: { id: string; date: string; slot: Slot; status: 'completed' | 'skipped'; sessionId?: string | null; durationSeconds?: number; now?: Date }) {
  const now = input.now ?? new Date();
  return {
    id: input.id,
    date: input.date,
    slot: input.slot,
    status: input.status,
    sessionId: input.sessionId ?? null,
    durationSeconds: Math.max(0, Math.min(14_400, Math.round(input.durationSeconds ?? 0))),
    ...(input.status === 'completed' ? { completedAt: now.toISOString() } : {}),
    clientUpdatedAt: now.toISOString(),
  };
}

/** 125 → "2:05", 3725 → "1:02:05". */
export function formatClock(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** Calendar rows (Sunday first) for a run of days; null pads the first and last week. */
export function calendarWeeks<T extends { date: string }>(days: T[]): (T | null)[][] {
  if (!days.length) return [];
  const first = new Date(`${days[0]!.date}T00:00:00Z`).getUTCDay();
  const cells: (T | null)[] = [...Array<null>(first).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks: (T | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** yyyy-mm-dd shifted by n days (UTC calendar arithmetic). */
export function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** First and last day of the month containing `date`. */
export function monthRange(date: string) {
  const [y, m] = date.split('-').map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, '0');
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(last).padStart(2, '0')}` };
}

export function shiftMonth(date: string, n: number) {
  const [y, m] = date.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 10);
}

/** Toggle a weekday (0 = Sunday) in a sorted list; never leaves the list empty. */
export function toggleDay(days: number[], d: number) {
  const next = days.includes(d) ? days.filter((x) => x !== d) : [...days, d];
  return next.length ? [...new Set(next)].sort((a, b) => a - b) : days;
}

/** "HH:MM" (or "HH:MM:SS") for <input type=time>; null stays null. */
export const hhmm = (v: string | null | undefined) => (v ? v.slice(0, 5) : '');
