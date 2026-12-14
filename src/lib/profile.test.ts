import { describe, expect, it } from 'vitest';
import { deleteConfirmed, fontScaleOf, prefsPayload, textSizeOf, timeZones, toHHMM, type NotificationPrefs } from './profile';

const base: NotificationPrefs = {
  pushEnabled: true,
  emailEnabled: false,
  categories: { campaign: false },
  quietHoursStart: '22:00:00',
  quietHoursEnd: null,
  windows: [
    { start: '06:00', end: '09:00:00' },
    { start: '10:00', end: '10:00' },
    { start: '', end: '12:00' },
  ],
  dailyMantraTime: '07:00:00',
  studyReminderTime: '',
  maxPerDay: 99,
};

describe('profile helpers', () => {
  it('normalises times', () => {
    expect(toHHMM('07:05:00')).toBe('07:05');
    expect(toHHMM('7:05')).toBeNull();
    expect(toHHMM(null)).toBeNull();
    expect(toHHMM('24:00')).toBeNull();
  });

  it('builds a valid notification prefs body', () => {
    const p = prefsPayload(base);
    expect(p.categories.campaign).toBe(false);
    expect(p.categories.upasona).toBe(true);
    expect(Object.keys(p.categories)).toHaveLength(14);
    expect(p.quietHoursStart).toBeNull(); // half-filled pair dropped
    expect(p.quietHoursEnd).toBeNull();
    expect(p.windows).toEqual([{ start: '06:00', end: '09:00' }]);
    expect(p.dailyMantraTime).toBe('07:00');
    expect(p.studyReminderTime).toBeNull();
    expect(p.maxPerDay).toBe(30);
    expect(prefsPayload({ ...base, quietHoursEnd: '05:00', maxPerDay: 0 })).toMatchObject({ quietHoursStart: '22:00', quietHoursEnd: '05:00', maxPerDay: 1 });
  });

  it('maps font scale and text size both ways', () => {
    expect(textSizeOf(fontScaleOf('lg'))).toBe('lg');
    expect(textSizeOf(1)).toBe('md');
    expect(textSizeOf(2)).toBe('xl');
    expect(textSizeOf(null)).toBe('md');
  });

  it('confirms deletion only with the word', () => {
    expect(deleteConfirmed(' delete ')).toBe(true);
    expect(deleteConfirmed('DELET')).toBe(false);
  });

  it('keeps the saved zone in the picker', () => {
    const z = timeZones('Mars/Olympus');
    expect(z[0]).toBe('Mars/Olympus');
    expect(z).toContain('Asia/Dhaka');
  });
});
