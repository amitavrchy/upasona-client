import { describe, expect, it } from 'vitest';
import { TRX_RE, addMonths, needsTransactionId, owedNow, payableMonths, periodLabel, type Dues, type MemberPayment } from './membership';

const due = (period: string, status: Dues['status'] = 'due', amount = 20000): Dues => ({ id: period, period, amount, currency: 'BDT', status, paidAt: null, paymentId: null, waivedReason: null });
const pay = (periods: string[], status: MemberPayment['status'] = 'submitted'): MemberPayment => ({
  id: periods.join(),
  amount: 1,
  currency: 'BDT',
  method: 'bkash',
  transactionId: 'X',
  payerAccount: null,
  paidOn: '2026-12-01',
  periods,
  status,
  note: null,
  reviewNote: null,
  receiptNo: null,
  createdAt: '',
});

describe('membership months', () => {
  it('moves across years and labels months', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -13)).toBe('2025-12');
    expect(periodLabel('2026-12', 'en-IN')).toBe('December 2026');
    expect(periodLabel('2026-12', 'bn-BD')).toContain('২০২৬');
  });

  it('lists owed months first, skips ones awaiting review, then months ahead', () => {
    const dues = [due('2026-12'), due('2026-11', 'due', 15000), due('2026-10', 'paid'), due('2026-09', 'waived')];
    const months = payableMonths({ monthlyFee: 20000 }, dues, [pay(['2027-01'])], '2026-12', 3);
    expect(months).toEqual([
      { period: '2026-11', amount: 15000, owed: true },
      { period: '2026-12', amount: 20000, owed: true },
      { period: '2027-02', amount: 20000, owed: false },
      { period: '2027-03', amount: 20000, owed: false },
    ]);
    expect(owedNow(months).map((m) => m.period)).toEqual(['2026-11', '2026-12']);
    // A pending payment for an owed month hides it; a rejected one doesn't.
    expect(payableMonths({ monthlyFee: 20000 }, dues, [pay(['2026-11'])], '2026-12', 0).map((m) => m.period)).toEqual(['2026-12']);
    expect(payableMonths({ monthlyFee: 20000 }, dues, [pay(['2026-11'], 'rejected')], '2026-12', 0).map((m) => m.period)).toEqual(['2026-11', '2026-12']);
  });

  it('offers no months ahead when there are no monthly dues', () => {
    expect(payableMonths({ monthlyFee: 0 }, [], [], '2026-12', 12)).toEqual([]);
  });

  it('asks for a transaction ID for wallets and banks only', () => {
    expect(needsTransactionId('bkash')).toBe(true);
    expect(needsTransactionId('bank')).toBe(true);
    expect(needsTransactionId('cash')).toBe(false);
    expect(TRX_RE.test('9AB3CD4EF5')).toBe(true);
    expect(TRX_RE.test('ab')).toBe(false);
    expect(TRX_RE.test('has space')).toBe(false);
  });
});
