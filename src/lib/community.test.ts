import { describe, expect, it } from 'vitest';
import { countdown, owesContribution, byDay, canCancelBooking, formatMoney, freeSlots, minimumMinor, nextVote, parseTags, ratingLabel, toMinor, tzOffset, zonedInstant } from './community';

describe('timezones', () => {
  it('computes offsets and wall-clock instants', () => {
    expect(tzOffset('Asia/Dhaka', new Date('2026-01-01T00:00:00Z'))).toBe(360);
    expect(zonedInstant('2026-03-02', '09:30', 'Asia/Dhaka').toISOString()).toBe('2026-03-02T03:30:00.000Z');
    expect(zonedInstant('2026-07-01', '10:00', 'Europe/London').toISOString()).toBe('2026-07-01T09:00:00.000Z');
  });
});

describe('freeSlots', () => {
  const now = new Date('2026-03-01T00:00:00Z').getTime();
  // 2026-03-02 is a Monday (day 1).
  const a = { timezone: 'Asia/Dhaka', weeklyHours: [{ day: 1, start: '09:00', end: '12:00' }], busy: [{ startsAt: '2026-03-02T04:00:00Z', endsAt: '2026-03-02T05:00:00Z' }] };
  it('respects hours, duration and busy times', () => {
    expect(freeSlots(a, '2026-03-02', 60, now)).toEqual(['09:00', '11:00']);
  });
  it('has nothing on other days and honours the lead time', () => {
    expect(freeSlots(a, '2026-03-03', 60, now)).toEqual([]);
    expect(freeSlots({ ...a, busy: [] }, '2026-03-02', 60, new Date('2026-03-02T02:00:00Z').getTime())).toEqual(['10:00', '10:30', '11:00']);
  });
  it('defaults to daytime when no hours are set', () => {
    const s = freeSlots({ timezone: 'Asia/Dhaka', weeklyHours: [], busy: [] }, '2026-03-02', 60, now);
    expect(s[0]).toBe('06:00');
    expect(s.at(-1)).toBe('19:00');
  });
});

describe('helpers', () => {
  it('money', () => {
    expect(toMinor(10.5, 'BDT')).toBe(1050);
    expect(toMinor(500, 'JPY')).toBe(500);
    expect(minimumMinor('USD')).toBe(100);
    expect(formatMoney(150000, 'BDT', 'en-IN')).toContain('1,500');
  });
  it('bookings and ratings', () => {
    const now = Date.parse('2026-03-01T00:00:00Z');
    expect(canCancelBooking({ status: 'accepted', startsAt: '2026-03-02T00:00:00Z' }, now)).toBe(true);
    expect(canCancelBooking({ status: 'completed', startsAt: '2026-03-02T00:00:00Z' }, now)).toBe(false);
    expect(ratingLabel(4.56, 3)).toBe('★ 4.6 (3)');
    expect(ratingLabel(0, 0)).toBeNull();
  });
  it('groups by day', () => {
    const g = byDay([{ startsAt: '2026-03-01T10:00:00Z' }, { startsAt: '2026-03-01T12:00:00Z' }, { startsAt: '2026-03-02T10:00:00Z' }], 'UTC');
    expect(g.map((x) => [x.day, x.items.length])).toEqual([['2026-03-01', 2], ['2026-03-02', 1]]);
  });
  it('forum', () => {
    expect(parseTags('Gita, gita ,, yoga,a,bb,cc,dd,ee')).toEqual(['gita', 'yoga', 'bb', 'cc', 'dd']);
    expect(nextVote(1, 1)).toBe(0);
    expect(nextVote(0, -1)).toBe(-1);
  });
});

describe('onusthan invites', () => {
  it('knows when a contribution is owed', () => {
    expect(owesContribution({ contributionAmount: 50000, contributionStatus: 'none' })).toBe(true);
    expect(owesContribution({ contributionAmount: 50000, contributionStatus: 'rejected' })).toBe(true);
    expect(owesContribution({ contributionAmount: 50000, contributionStatus: 'submitted' })).toBe(false);
    expect(owesContribution({ contributionAmount: null, contributionStatus: 'none' })).toBe(false);
  });
  it('counts down to the start', () => {
    const now = Date.parse('2026-12-29T00:00:00Z');
    expect(countdown('2026-12-30T02:05:00Z', now)).toEqual({ days: 1, hours: 2, minutes: 5 });
    expect(countdown('2026-12-28T00:00:00Z', now)).toEqual({ days: 0, hours: 0, minutes: 0 });
  });
});
