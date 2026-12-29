import { describe, expect, it } from 'vitest';
import { countDone, editable, groupByTime, monthGrid, shade, shiftMonth, toggle } from './conduct';

describe('conduct tracker helpers', () => {
  it('allows today and the past 62 days only', () => {
    expect(editable('2026-12-29', '2026-12-29')).toBe(true);
    expect(editable('2026-12-30', '2026-12-29')).toBe(false);
    expect(editable('2026-10-28', '2026-12-29')).toBe(true);
    expect(editable('2026-10-27', '2026-12-29')).toBe(false);
  });
  it('moves between months across years', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });
  it('lays out a Sunday-first month', () => {
    const g = monthGrid('2026-12'); // 1 Dec 2026 is a Tuesday
    expect(g[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(g.flat().filter(Boolean)).toHaveLength(31);
    expect(g.every((w) => w.length === 7)).toBe(true);
  });
  it('groups, counts, shades and toggles', () => {
    const items = [{ key: 'a', name: { bn: 'ক' }, timeOfDay: 'evening' as const }, { key: 'b', name: { bn: 'খ' }, timeOfDay: 'morning' as const }, { key: 'c', name: { bn: 'গ' } }];
    expect(groupByTime(items).map((g) => g.time)).toEqual(['morning', 'evening', 'any']);
    expect(countDone(['a', 'gone'], items)).toBe(1);
    expect([shade(0, 3), shade(1, 3), shade(2, 3), shade(3, 3)]).toEqual([0, 1, 2, 3]);
    expect(toggle(['a'], 'a')).toEqual([]);
    expect(toggle(['a'], 'b')).toEqual(['a', 'b']);
  });
});
