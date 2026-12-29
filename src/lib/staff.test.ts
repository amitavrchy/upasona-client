import { describe, expect, it } from 'vitest';
import { canMessage, canReviewPayments, donationOf, duesOf, isSameForAll, isStaffApiRoute, messageFor, parsePermissions, recipientOf, render, reviewBase, smsUri, unknownPlaceholders, whatsappUri } from './staff';

const ID = '0b6f1c1e-2a3b-4c5d-8e9f-0a1b2c3d4e5f';

describe('staff permissions', () => {
  it('reads /admin/rbac/me and gates each tool like the mobile app', () => {
    const p = parsePermissions({ role: 'moderator', permissions: { messaging: ['read', 'write'], payments: ['read'] } });
    expect(canMessage(p)).toBe(true);
    expect(canReviewPayments(p)).toBe(false);
    expect(canReviewPayments(parsePermissions({ permissions: { payments: ['read', 'review'] } }))).toBe(true);
    expect(parsePermissions(null)).toEqual({});
  });

  it('lets only the staff tool routes through the BFF', () => {
    for (const [m, p] of [
      ['GET', 'admin/rbac/me'],
      ['GET', 'admin/messaging/recipients'],
      ['GET', 'admin/messaging/templates/active'],
      ['POST', 'admin/messaging/log'],
      ['GET', 'admin/donations'],
      ['POST', `admin/donations/${ID}/verify`],
      ['POST', `admin/membership/payments/${ID}/reject`],
    ] as const)
      expect(isStaffApiRoute(m, p), `${m} ${p}`).toBe(true);
    for (const [m, p] of [
      ['POST', 'admin/rbac/me'],
      ['PUT', 'admin/rbac/matrix/admin/users'],
      ['GET', 'admin/users'],
      ['POST', `admin/donations/${ID}/refund`],
      ['DELETE', 'admin/messaging/log'],
      ['GET', 'admin/donations/report'],
    ] as const)
      expect(isStaffApiRoute(m, p), `${m} ${p}`).toBe(false);
  });
});

describe('messaging', () => {
  it('fills placeholders and keeps unknown or empty ones visible', () => {
    expect(render('Hi {name}, {owed} {x}', { name: 'Ram', owed: '' })).toBe('Hi Ram, {owed} {x}');
    expect(unknownPlaceholders('{name} {nmae}')).toEqual(['nmae']);
  });
  it('adds the signature once', () => {
    expect(messageFor('Hello {name}', { name: 'Sita' }, ' - BA ')).toBe('Hello Sita\n- BA');
    expect(messageFor('Hello\n- BA', {}, '- BA')).toBe('Hello\n- BA');
  });
  it('knows when one group SMS fits everyone', () => {
    expect(isSameForAll('Meeting at {org}')).toBe(true);
    expect(isSameForAll('Dear {name}')).toBe(false);
  });
  it('builds sms and WhatsApp links', () => {
    expect(smsUri(['+880 1711-000000', '01811'], 'a b')).toBe('sms:+8801711000000,01811?body=a%20b');
    expect(smsUri(['1'], 'x', true)).toBe('sms:1&body=x');
    expect(whatsappUri('+880 1711', 'hi')).toBe('https://wa.me/8801711?text=hi');
  });
  it('reads recipients', () => {
    expect(recipientOf({ userId: 'u', phone: '1', vars: { owed: 50, x: null } })).toMatchObject({ userId: 'u', name: null, owedMonths: 0, vars: { owed: '50', x: '' } });
  });
});

describe('payment review', () => {
  it('maps donations and dues to one queue shape', () => {
    const d = donationOf({ id: ID, amount: 50000, donorName: 'A', donorPhone: '017', method: 'bkash', transactionId: 'T1', message: 'hi' }, () => 'Appeal');
    expect(d).toMatchObject({ kind: 'donation', currency: 'BDT', contact: '017', what: 'Appeal', note: 'hi' });
    expect(reviewBase(d)).toBe(`/admin/donations/${ID}`);
    const m = duesOf({ id: ID, amount: 200, currency: 'BDT', fullName: 'B', memberNo: 'M1', periods: ['2026-01', '2026-02'] });
    expect(m).toMatchObject({ kind: 'dues', who: 'B', contact: 'M1', what: '2026-01, 2026-02' });
    expect(reviewBase(m)).toBe(`/admin/membership/payments/${ID}`);
  });
});
