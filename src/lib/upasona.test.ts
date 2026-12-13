import { describe, expect, it } from 'vitest';
import { addDays, calendarWeeks, formatClock, guestToday, logRecord, monthRange, shiftMonth, toggleDay, withLog, type Schedule } from './upasona';

const schedule: Schedule = {
  region: { id: 'r', name: { bn: 'ঢাকা' }, timezone: 'Asia/Dhaka' },
  from: '2026-12-13',
  to: '2026-12-13',
  days: [
    {
      date: '2026-12-13',
      morning: { time: '05:30', startsAt: '2026-12-12T23:30:00.000Z', windowMinutes: 60, sessionId: 's1', note: null },
      evening: { time: '18:15', startsAt: '2026-12-13T12:15:00.000Z', windowMinutes: 60, sessionId: 'missing', note: null },
    },
  ],
  sessions: { s1: { id: 's1', slug: 'm', slot: 'morning', title: { bn: 'প্রভাতী' }, lyrics: null, transliteration: null, meaning: null, audioUrl: null, durationSeconds: 900 } },
};

describe('upasona helpers', () => {
  it('derives a guest today from the public schedule', () => {
    const t = guestToday(schedule, Date.parse('2026-12-13T00:00:00Z'));
    expect(t.slots.map((s) => s.state)).toEqual(['open', 'upcoming']);
    expect(t.slots[0]!.session?.id).toBe('s1');
    expect(t.slots[1]!.session).toBeNull();
    expect(guestToday(schedule, Date.parse('2026-12-13T13:20:00Z')).slots.map((s) => s.state)).toEqual(['missed', 'missed']);
    expect(guestToday({ ...schedule, days: [] }, 0).slots[0]!.state).toBe('unscheduled');
  });

  it('builds sync log records and applies them locally', () => {
    const now = new Date('2026-12-13T01:00:00Z');
    const done = logRecord({ id: 'l1', date: '2026-12-13', slot: 'morning', status: 'completed', durationSeconds: 99999.4, now });
    expect(done).toMatchObject({ durationSeconds: 14400, completedAt: now.toISOString(), clientUpdatedAt: now.toISOString(), sessionId: null });
    const skip = logRecord({ id: 'l2', date: '2026-12-13', slot: 'evening', status: 'skipped', now });
    expect(skip).not.toHaveProperty('completedAt');
    const t = withLog(guestToday(schedule, 0), 'evening', { ...skip, completedAt: null });
    expect(t.slots[1]!.state).toBe('skipped');
    expect(t.slots[0]!.state).toBe('upcoming');
  });

  it('formats a clock', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(125)).toBe('2:05');
    expect(formatClock(3725)).toBe('1:02:05');
  });

  it('lays out calendar weeks starting on Sunday', () => {
    const days = Array.from({ length: 31 }, (_, i) => ({ date: addDays('2026-12-01', i) })); // 1 Dec 2026 is a Tuesday
    const weeks = calendarWeeks(days);
    expect(weeks[0]!.slice(0, 2)).toEqual([null, null]);
    expect(weeks[0]![2]!.date).toBe('2026-12-01');
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
  });

  it('does date arithmetic', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(monthRange('2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(shiftMonth('2026-12-13', 1)).toBe('2027-01-01');
    expect(shiftMonth('2026-01-31', -1)).toBe('2025-12-01');
  });

  it('toggles weekdays but keeps at least one', () => {
    expect(toggleDay([0, 1, 2], 1)).toEqual([0, 2]);
    expect(toggleDay([3], 3)).toEqual([3]);
    expect(toggleDay([5, 1], 3)).toEqual([1, 3, 5]);
  });
});
