import { describe, expect, it } from 'vitest';
import { dailyTarget, radarPoints, todayValue, toggle, toPath, type Day } from './ashtanga';

const day: Day = { id: null, date: '2026-12-13', yama: ['ahimsa', 'satya'], niyama: [], asanaMinutes: 12, pratyaharaSeconds: 150, dharanaSeconds: 0, dhyanaSeconds: 600, samadhiReflected: true, pranayamaMinutes: 7, clientUpdatedAt: null };
const targets = { asanaMinutes: 20, pranayamaMinutes: 10, pratyaharaMinutes: 5, dharanaMinutes: 10, dhyanaMinutes: 15 };

describe('ashtanga helpers', () => {
  it('reads today in display units', () => {
    expect(todayValue(day, 'yama')).toBe(2);
    expect(todayValue(day, 'asana')).toBe(12);
    expect(todayValue(day, 'pranayama')).toBe(7);
    expect(todayValue(day, 'pratyahara')).toBe(3);
    expect(todayValue(day, 'dhyana')).toBe(10);
    expect(todayValue(day, 'samadhi')).toBe(1);
  });

  it('knows daily targets', () => {
    expect(dailyTarget(targets, 'yama', 5)).toBe(5);
    expect(dailyTarget(targets, 'dhyana')).toBe(15);
    expect(dailyTarget(targets, 'samadhi')).toBe(1);
  });

  it('toggles checklist keys', () => {
    expect(toggle(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggle(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('places radar points clockwise from the top and clamps scores', () => {
    const pts = radarPoints([1, 1, 0.5, 2], 10);
    expect(pts[0]).toEqual([0, -10]);
    expect(pts[1]).toEqual([10, 0]);
    expect(pts[2]).toEqual([0, 5]);
    expect(pts[3]).toEqual([-10, 0]);
    expect(radarPoints([-1], 10)[0]).toEqual([0, 0]);
    expect(toPath([[0, 1], [2, 3]])).toBe('M0,1L2,3Z');
  });
});
