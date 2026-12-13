import { describe, expect, it } from 'vitest';
import { addDays, followedIds, upcomingFrom, hhmm, markers, monthBounds, monthGrid, parsePlace, placeKey, placeQuery, shiftMonth, todayIn } from './panjika';

describe('panjika helpers', () => {
  it('builds month grids starting on Sunday', () => {
    const g = monthGrid(2026, 12); // 1 Dec 2026 is a Tuesday
    expect(g[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(g.flat().filter(Boolean)).toHaveLength(31);
    expect(g.every((w) => w.length === 7)).toBe(true);
    expect(monthGrid(2028, 2).flat().filter(Boolean)).toHaveLength(29);
  });
  it('shifts months and dates across years', () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(monthBounds(2026, 2)).toEqual({ from: '2026-02-01', to: '2026-02-28' });
  });
  it('lists markers for special days and festivals', () => {
    expect(markers(undefined)).toEqual([]);
    expect(markers({ special: [{ key: 'ekadashi', name: { bn: 'x' } }], festivals: [{} as never] })).toEqual(['ekadashi', 'festival']);
  });
  it('parses stored places defensively', () => {
    expect(parsePlace(null)).toEqual({ kind: 'auto' });
    expect(parsePlace('{bad')).toEqual({ kind: 'auto' });
    expect(parsePlace(JSON.stringify({ kind: 'region', code: 'BD-DHK' }))).toEqual({ kind: 'region', code: 'BD-DHK' });
    expect(parsePlace(JSON.stringify({ kind: 'location', lat: 51.50735, lng: -0.12776, tz: 'Europe/London' }))).toEqual({ kind: 'location', lat: 51.51, lng: -0.13, tz: 'Europe/London' });
    expect(parsePlace(JSON.stringify({ kind: 'location', lat: 120, lng: 0, tz: 'UTC' }))).toEqual({ kind: 'auto' });
  });
  it('maps places to routes and cache keys', () => {
    expect(placeQuery({ kind: 'auto' })).toEqual({ path: '/panjika/range', query: {} });
    expect(placeQuery({ kind: 'region', code: 'IN-KOL' }).query).toEqual({ region: 'IN-KOL' });
    expect(placeQuery({ kind: 'location', lat: 1, lng: 2, tz: 'UTC' })).toEqual({ path: '/panjika/location', query: { lat: 1, lng: 2, tz: 'UTC' } });
    expect(placeKey({ kind: 'location', lat: 1, lng: 2, tz: 'UTC' })).toBe('l:1,2,UTC');
  });
  it('formats dates in a time zone and settings time', () => {
    const now = new Date('2026-12-13T20:00:00Z');
    expect(todayIn('Asia/Dhaka', now)).toBe('2026-12-14');
    expect(todayIn('America/New_York', now)).toBe('2026-12-13');
    expect(hhmm('06:30:00')).toBe('06:30');
    expect(hhmm(null)).toBe('07:00');
    expect([...followedIds([{ id: 'a', slug: 's', name: { bn: 'x' }, subscribedAt: '' }])]).toEqual(['a']);
  });
});

describe('upcomingFrom', () => {
  it('flattens days and lists multi-day festivals once', () => {
    const fest = { id: 'f', slug: 'durga-puja', name: { bn: 'দুর্গাপূজা' }, date: '2026-10-17', endDate: '2026-10-19' } as never;
    const day = (date: string, extra: object = {}) => ({ date, special: [], festivals: [fest], ...extra }) as never;
    const out = upcomingFrom([day('2026-10-16', { festivals: [] }), day('2026-10-18', { special: [{ key: 'ekadashi', name: { bn: 'e' } }] }), day('2026-10-19')], '2026-10-18');
    expect(out.map((e) => `${e.date}:${e.key}`)).toEqual(['2026-10-18:ekadashi', '2026-10-18:durga-puja']);
  });
});
