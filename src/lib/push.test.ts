import { describe, expect, it } from 'vitest';
import { deepLinkToPath, firebaseConfigFrom, pushState } from './push';

const full = {
  NEXT_PUBLIC_FIREBASE_API_KEY: 'k',
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'p',
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '1',
  NEXT_PUBLIC_FIREBASE_APP_ID: 'a',
  NEXT_PUBLIC_FIREBASE_VAPID_KEY: 'v',
};

describe('push helpers', () => {
  it('needs every Firebase key', () => {
    expect(firebaseConfigFrom({})).toBeNull();
    expect(firebaseConfigFrom({ ...full, NEXT_PUBLIC_FIREBASE_VAPID_KEY: ' ' })).toBeNull();
    expect(firebaseConfigFrom(full)).toMatchObject({ apiKey: 'k', vapidKey: 'v', authDomain: undefined });
  });

  it('derives the settings state', () => {
    const base = { configured: true, supported: true, permission: 'default' as NotificationPermission, hasToken: false };
    expect(pushState({ ...base, configured: false })).toBe('not-configured');
    expect(pushState({ ...base, supported: false })).toBe('unsupported');
    expect(pushState({ ...base, permission: null })).toBe('unsupported');
    expect(pushState({ ...base, permission: 'denied' })).toBe('blocked');
    expect(pushState(base)).toBe('off');
    expect(pushState({ ...base, permission: 'granted' })).toBe('off');
    expect(pushState({ ...base, permission: 'granted', hasToken: true })).toBe('on');
  });

  it('maps deep links to safe in-app paths', () => {
    const o = 'https://app.example';
    expect(deepLinkToPath(undefined, o)).toBe('/inbox');
    expect(deepLinkToPath('/panjika?d=1', o)).toBe('/panjika?d=1');
    expect(deepLinkToPath('//evil.example/x', o)).toBe('/inbox');
    expect(deepLinkToPath('upasona://scripture/bhagavad-gita', o)).toBe('/scripture/bhagavad-gita');
    expect(deepLinkToPath('https://app.example/quiz#t', o)).toBe('/quiz#t');
    expect(deepLinkToPath('https://evil.example/quiz', o)).toBe('/inbox');
    expect(deepLinkToPath('javascript:alert(1)', o)).toBe('/inbox');
  });
});
