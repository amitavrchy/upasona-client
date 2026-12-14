// Membership and monthly dues: types and pure helpers (unit-tested).

type Localized = Record<string, string | undefined>;

export type MembershipStatus = 'pending' | 'active' | 'rejected' | 'suspended' | 'cancelled';
export type PaymentMethod = 'bkash' | 'nagad' | 'rocket' | 'upay' | 'bank' | 'cash' | 'other';
export const PAYMENT_METHODS: PaymentMethod[] = ['bkash', 'nagad', 'rocket', 'upay', 'bank', 'cash', 'other'];
export const METHOD_NAMES: Record<PaymentMethod, string> = { bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', upay: 'Upay', bank: 'Bank', cash: 'Cash', other: 'Other' };

export type PaymentAccount = { method: PaymentMethod; label: string; account: string; accountType?: string; instructions?: Localized & { bn: string } };
export type MembershipOptions = {
  applicationsOpen: boolean;
  tiers: { id: string; code: string; name: Localized; description: Localized | null; monthlyFee: number; currency: string; openForApplication: boolean }[];
  roles: { id: string; code: string; name: Localized }[];
  paymentAccounts: PaymentAccount[];
  dueDay: number;
  maxAdvanceMonths: number;
  currentPeriod: string;
};
export type Dues = { id: string; period: string; amount: number; currency: string; status: 'due' | 'paid' | 'waived'; paidAt: string | null; paymentId: string | null; waivedReason: string | null };
export type MemberPayment = {
  id: string;
  amount: number;
  currency: string;
  method: PaymentMethod;
  transactionId: string | null;
  payerAccount: string | null;
  paidOn: string;
  periods: string[];
  status: 'submitted' | 'verified' | 'rejected';
  note: string | null;
  reviewNote: string | null;
  receiptNo: string | null;
  createdAt: string;
};
export type MyMembership = {
  membership: null | {
    id: string;
    memberNo: string | null;
    status: MembershipStatus;
    fullName: string;
    phone: string | null;
    monthlyFee: number;
    currency: string;
    statusReason: string | null;
    duesStartPeriod: string | null;
    appliedAt: string | null;
    approvedAt: string | null;
    tier: { id: string; code: string; name: Localized } | null;
    role: { id: string; code: string; name: Localized } | null;
  };
  summary?: { currentPeriod: string; owedMonths: number; owedAmount: number; pendingPayments: number; pendingAmount: number; paidThrough: string | null };
  dues?: Dues[];
  payments?: MemberPayment[];
};
export type Appeal = {
  id: string;
  title: Localized;
  message: Localized;
  suggestedAmount: number | null;
  currency: string;
  deadline: string | null;
  sentAt: string | null;
  campaign: { id: string; slug: string; title: Localized } | null;
};

/** 'YYYY-MM' moved by n months. */
export function addMonths(period: string, n: number): string {
  const [y, m] = period.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

/** "2026-12" → "December 2026" in the reader's language. */
export function periodLabel(period: string, tag = 'en-IN', month: 'long' | 'short' = 'long'): string {
  const [y, m] = period.split('-').map(Number);
  return new Intl.DateTimeFormat(tag, { month, year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)));
}

export type PayableMonth = { period: string; amount: number; owed: boolean };

/**
 * Months a member can pay for now: every owed month not already in a payment awaiting review,
 * then months ahead (up to the advance limit) at the current fee.
 */
export function payableMonths(m: { monthlyFee: number }, dues: Dues[], payments: MemberPayment[], current: string, maxAdvance: number): PayableMonth[] {
  const pending = new Set(payments.filter((p) => p.status === 'submitted').flatMap((p) => p.periods));
  const owed = dues
    .filter((d) => d.status === 'due' && !pending.has(d.period))
    .map((d) => ({ period: d.period, amount: d.amount, owed: d.period <= current }))
    .sort((a, b) => a.period.localeCompare(b.period));
  if (m.monthlyFee <= 0) return owed;
  const known = new Set(dues.map((d) => d.period));
  const ahead: PayableMonth[] = [];
  for (let i = 1; i <= maxAdvance; i++) {
    const p = addMonths(current, i);
    if (!known.has(p) && !pending.has(p)) ahead.push({ period: p, amount: m.monthlyFee, owed: false });
  }
  return [...owed, ...ahead];
}

/** Wallet and bank payments need the transaction ID; cash handed over in person doesn't. */
export const needsTransactionId = (method: PaymentMethod) => method !== 'cash' && method !== 'other';
export const TRX_RE = /^[A-Za-z0-9\-_/]{4,60}$/;

/** Months to show as owed now (not months paid ahead). */
export const owedNow = (months: PayableMonth[]) => months.filter((m) => m.owed);
