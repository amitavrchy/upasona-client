import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { endsSoon, isPremiumRequired, premiumFeatureOf, premiumStatusKey, signedOutPremium } from './premium';

describe('premium', () => {
  it('recognises the server premium_required answer and its feature', () => {
    const e = new ApiError(403, 'This needs premium membership', 'premium_required', { feature: 'panjika', signedIn: true });
    expect(isPremiumRequired(e)).toBe(true);
    expect(premiumFeatureOf(e)).toBe('panjika');
    expect(isPremiumRequired(new ApiError(403, 'No access', 'forbidden'))).toBe(false);
    expect(isPremiumRequired(new Error('x'))).toBe(false);
    expect(premiumFeatureOf(new ApiError(404, 'Not found'))).toBeNull();
  });

  it('warns 5 days or fewer before premium ends', () => {
    expect(endsSoon({ active: true, reason: 'member', daysLeft: 5 })).toBe(true);
    expect(endsSoon({ active: true, reason: 'member', daysLeft: 6 })).toBe(false);
    expect(endsSoon({ active: true, reason: 'free_membership', daysLeft: null })).toBe(false);
    expect(endsSoon({ active: false, reason: 'dues_overdue', daysLeft: null })).toBe(false);
  });

  it('picks the message for each status', () => {
    expect(premiumStatusKey({ active: true, reason: 'staff', daysLeft: null })).toBe('premium.staff');
    expect(premiumStatusKey({ active: true, reason: 'member', daysLeft: 20 })).toBe('premium.on');
    expect(premiumStatusKey({ active: true, reason: 'member', daysLeft: 2 })).toBe('premium.endsSoon');
    expect(premiumStatusKey({ active: false, reason: 'dues_overdue', daysLeft: null })).toBe('premium.overdue');
    expect(premiumStatusKey({ active: false, reason: 'not_member', daysLeft: null })).toBe('premium.notMember');
    expect(premiumStatusKey({ active: false, reason: 'signed_out', daysLeft: null })).toBe('premium.signedOut');
  });

  it('builds the signed-out view from public settings', () => {
    const s = signedOutPremium({ 'premium.features': ['videos'], 'premium.graceDays': 15, 'premium.benefits': [{ icon: 'x', title: { bn: 'ভিডিও' } }] });
    expect(s).toMatchObject({ active: false, reason: 'signed_out', features: ['videos'], graceDays: 15, packages: [1, 3, 6, 12] });
    expect(s.benefits).toHaveLength(1);
  });
});
