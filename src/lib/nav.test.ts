import { describe, expect, it } from 'vitest';
import { en } from './i18n/en';
import { activeNav, ACCOUNT_NAV, BOTTOM_NAV, bottomKey, HUBS, PRIMARY_NAV } from './nav';

describe('navigation', () => {
  it('has the main menu, a five-item bottom bar and the account items', () => {
    expect(PRIMARY_NAV.map((n) => n.key)).toEqual(['today', 'practice', 'learn', 'listen', 'sangathan', 'more']);
    expect(BOTTOM_NAV.map((n) => n.key)).toEqual(['today', 'practice', 'learn', 'sangathan', 'more']);
    expect(ACCOUNT_NAV.map((n) => n.key)).toEqual(['inbox', 'profile']);
  });

  it('lights up the hub of a feature page', () => {
    expect(activeNav('/')).toBe('today');
    expect(activeNav('/pranayam/anulom')).toBe('practice');
    expect(activeNav('/manage/payments')).toBe('sangathan');
    for (const p of ['/sandhya', '/nityakarma']) expect(activeNav(p)).toBe('practice');
    expect(activeNav('/scripture/gita/2')).toBe('learn');
    expect(activeNav('/audio')).toBe('listen');
    expect(bottomKey(activeNav('/audio'))).toBe('more');
    for (const p of ['/sangathan', '/membership/pay', '/events/x', '/donate', '/forum/abc']) expect(activeNav(p)).toBe('sangathan');
    expect(activeNav('/temples/x')).toBe('more');
    expect(activeNav('/listen')).toBe('listen');
    expect(activeNav('/profile/notifications')).toBe('profile');
    expect(activeNav('/inbox')).toBe('inbox');
    expect(activeNav('/login')).toBeNull();
    expect(activeNav('/dailyx')).toBeNull();
  });

  it('uses translated labels and unique routes', () => {
    const hrefs = HUBS.flatMap((h) => h.sections.flatMap((s) => s.items.map((i) => i.href)));
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const h of HUBS) {
      for (const k of [h.label, h.subtitle, ...h.sections.flatMap((s) => [s.title, ...s.items.map((i) => i.label)])]) if (k) expect(en).toHaveProperty([k]);
    }
  });
});
