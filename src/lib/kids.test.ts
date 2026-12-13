import { describe, expect, it } from 'vitest';
import { addTime, isLastPage, minutesLeft, narrationFor, parseTime, passValid, PIN_RE } from './kids';

describe('kids helpers', () => {
  it('tracks daily screen time', () => {
    const a = addTime(null, '2026-12-13', 30);
    expect(addTime(a, '2026-12-13', 45)).toEqual({ date: '2026-12-13', seconds: 75 });
    expect(addTime(a, '2026-12-14', 5)).toEqual({ date: '2026-12-14', seconds: 5 });
    expect(minutesLeft({ date: '2026-12-13', seconds: 600 }, '2026-12-13', 15)).toBe(5);
    expect(minutesLeft({ date: '2026-12-12', seconds: 6000 }, '2026-12-13', 15)).toBe(15);
    expect(minutesLeft({ date: '2026-12-13', seconds: 6000 }, '2026-12-13', 15)).toBe(0);
    expect(minutesLeft(null, '2026-12-13', null)).toBeNull();
    expect(parseTime('{bad')).toBeNull();
    expect(parseTime('{"date":"2026-12-13","seconds":3}')).toEqual({ date: '2026-12-13', seconds: 3 });
  });
  it('checks gate passes, pins and narration', () => {
    const now = Date.parse('2026-12-13T10:00:00Z');
    expect(passValid({ gateToken: 't', expiresAt: '2026-12-13T10:05:00Z' }, now)).toBe(true);
    expect(passValid({ gateToken: 't', expiresAt: '2026-12-13T10:00:05Z' }, now)).toBe(false);
    expect(passValid(null, now)).toBe(false);
    expect(PIN_RE.test('1234')).toBe(true);
    expect(PIN_RE.test('12a4')).toBe(false);
    expect(narrationFor({ bn: 'b', en: null }, 'en')).toBe('b');
    expect(narrationFor({ bn: 'b', en: 'e' }, 'en')).toBe('e');
    expect(isLastPage({ pages: [{}, {}] as never }, 1)).toBe(true);
  });
});
