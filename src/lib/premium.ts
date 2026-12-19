// Premium: which features need it, the caller's status and what it includes (unit-tested helpers).
import { ApiError } from './api';

type Localized = Record<string, string | undefined> & { bn: string };

export type PremiumReason = 'staff' | 'member' | 'free_membership' | 'not_member' | 'membership_inactive' | 'dues_overdue' | 'signed_out';
export type PremiumBenefit = { icon: string; title: Localized; body?: Localized };

/** GET /me/premium (signed in) or built from GET /settings (signed out). */
export type PremiumStatus = {
  active: boolean;
  reason: PremiumReason;
  until: string | null;
  daysLeft: number | null;
  features: string[];
  packages: number[];
  benefits: PremiumBenefit[];
  graceDays: number;
  tier?: { code: string; name: Localized } | null;
};

/** Public settings carry the premium list, offer and benefits for signed-out visitors. */
export function signedOutPremium(settings: Record<string, unknown>): PremiumStatus {
  return {
    active: false,
    reason: 'signed_out',
    until: null,
    daysLeft: null,
    features: (settings['premium.features'] as string[] | undefined) ?? [],
    packages: (settings['premium.packages'] as number[] | undefined) ?? [1, 3, 6, 12],
    benefits: (settings['premium.benefits'] as PremiumBenefit[] | undefined) ?? [],
    graceDays: (settings['premium.graceDays'] as number | undefined) ?? 15,
  };
}

/** The server's "this needs premium membership" answer (403 premium_required). */
export function isPremiumRequired(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 403 && error.errorCode === 'premium_required';
}

/** The feature a premium_required error is about, if the server named it. */
export function premiumFeatureOf(error: unknown): string | null {
  if (!isPremiumRequired(error)) return null;
  const d = error.details as { feature?: unknown } | undefined;
  return typeof d?.feature === 'string' ? d.feature : null;
}

/** Whether a premium member should be told their access ends soon (5 days or fewer left). */
export function endsSoon(s: Pick<PremiumStatus, 'active' | 'reason' | 'daysLeft'>): boolean {
  return s.active && s.reason === 'member' && s.daysLeft !== null && s.daysLeft <= 5;
}

/** Which message explains the status. */
export function premiumStatusKey(s: Pick<PremiumStatus, 'active' | 'reason' | 'daysLeft'>) {
  if (s.reason === 'staff') return 'premium.staff' as const;
  if (s.reason === 'free_membership') return 'premium.free' as const;
  if (s.active) return endsSoon(s) ? ('premium.endsSoon' as const) : ('premium.on' as const);
  switch (s.reason) {
    case 'dues_overdue':
      return 'premium.overdue' as const;
    case 'membership_inactive':
      return 'premium.inactive' as const;
    case 'signed_out':
      return 'premium.signedOut' as const;
    default:
      return 'premium.notMember' as const;
  }
}
