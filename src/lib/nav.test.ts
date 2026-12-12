import { describe, expect, it } from 'vitest';
import { en } from './i18n/en';
import { activeNav, ACCOUNT_NAV, HUBS, PRIMARY_NAV } from './nav';

describe('navigation', () => {
  it('has five primary destinations and the account items', () => {
    expect(PRIMARY_NAV.map((n) => n.key)).toEqual(['today', 'practice', 'learn', 'listen', 'more']);
    expect(ACCOUNT_NAV.map((n) => n.key)).toEqual(['inbox', 'profile']);
  });

  it('lights up the hub of a feature page', () => {
    expect(activeNav('/')).toBe('today');
    expect(activeNav('/pranayam/anulom')).toBe('practice');
    expect(activeNav('/scripture/gita/2')).toBe('learn');
    expect(activeNav('/audio')).toBe('listen');
    expect(activeNav('/forum/abc')).toBe('more');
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
