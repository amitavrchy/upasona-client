'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { formatMoney, methodName, minorFactor } from '@/lib/community';
import { INTL_TAG, pick, type LocalizedText } from '@/lib/i18n';
import { donationOf, duesOf, reviewBase, type PaymentKind, type PendingPayment } from '@/lib/staff';
import { useFormat, useLocale, useT } from '../locale-provider';
import { Dialog, Empty, ErrorState, Loading, PageHeader } from '../ui';
import { StaffOnly } from './staff';

const queueKey = (kind: PaymentKind) => ['staff', 'payments', kind] as const;

function useQueue(kind: PaymentKind) {
  const locale = useLocale();
  return useQuery({
    queryKey: [...queueKey(kind), locale],
    queryFn: async () =>
      kind === 'donation'
        ? (await api<Record<string, unknown>[]>('/admin/donations', { query: { status: 'pending', limit: 100 } })).map((r) => donationOf(r, (x) => (x ? pick(x as LocalizedText, locale) || null : null)))
        : (await api<Record<string, unknown>[]>('/admin/membership/payments', { query: { status: 'submitted', limit: 100 } })).map(duesOf),
  });
}

function ReviewDialog({ p, onClose, onDone }: { p: PendingPayment; onClose: () => void; onDone: (message: string) => void }) {
  const t = useT();
  const locale = useLocale();
  const factor = minorFactor(p.currency);
  const [amount, setAmount] = useState(() => (p.amount / factor).toFixed(factor === 1 ? 0 : 2));
  const [reason, setReason] = useState('');
  const received = Number(amount.trim());
  const minor = amount.trim() && Number.isFinite(received) ? Math.round(received * factor) : null;
  const act = useMutation({
    mutationFn: ({ action, body }: { action: 'verify' | 'reject'; body: Record<string, unknown> }) => api(`${reviewBase(p)}/${action}`, { method: 'POST', body }),
    onSuccess: (_, v) => onDone(t(v.action === 'verify' ? 'staff.verified' : 'staff.rejected')),
  });
  const verifyOff = act.isPending || (p.kind === 'donation' && (minor === null || minor <= 0));
  return (
    <Dialog open onClose={onClose} title={t('staff.review')}>
      <div className="stack">
        <p>
          <strong>
            {methodName(p.method)} · {p.transactionId ?? '—'}
          </strong>
          <br />
          {p.who} · {formatMoney(p.amount, p.currency, INTL_TAG[locale])}
        </p>
        <p className="muted small">{t('staff.reviewHint')}</p>
        {act.error ? <ErrorState error={act.error} /> : null}
        {p.kind === 'donation' ? (
          <label className="field">
            <span>
              {t('staff.amountReceived')} ({p.currency})
            </span>
            <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
          </label>
        ) : null}
        <button
          type="button"
          className="btn btn-primary"
          disabled={verifyOff}
          onClick={() => act.mutate({ action: 'verify', body: p.kind === 'donation' && minor !== p.amount ? { amount: minor } : {} })}
        >
          ✓ {t('staff.verify')}
        </button>
        <hr />
        <label className="field">
          <span>{t('staff.reason')}</span>
          <textarea className="input" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        <button type="button" className="btn" disabled={act.isPending || reason.trim().length < 3} onClick={() => act.mutate({ action: 'reject', body: { reason: reason.trim() } })}>
          ✕ {t('staff.reject')}
        </button>
      </div>
    </Dialog>
  );
}

function Queue({ kind, onDone }: { kind: PaymentKind; onDone: (message: string) => void }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const qc = useQueryClient();
  const q = useQueue(kind);
  const [open, setOpen] = useState<PendingPayment | null>(null);
  if (q.isPending) return <Loading lines={4} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data.length) return <Empty>{t('staff.reviewNone')}</Empty>;
  return (
    <div className="stack">
      <p className="muted small">{t('staff.reviewHint')}</p>
      <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {q.data.map((p) => (
          <li key={p.id} className="card stack" style={{ gap: 4 }}>
            <strong>
              {formatMoney(p.amount, p.currency, INTL_TAG[locale])} · {methodName(p.method)}
            </strong>
            <span>{[p.who, p.contact].filter(Boolean).join(' · ')}</span>
            {p.what ? <span className="muted small">{p.what}</span> : null}
            <span className="muted small">{[p.transactionId ? `TrxID ${p.transactionId}` : null, p.payerAccount, p.paidOn ? f.date(p.paidOn) : null].filter(Boolean).join(' · ')}</span>
            {p.note ? <span className="small">“{p.note}”</span> : null}
            <button type="button" className="btn btn-sm btn-primary self-start" onClick={() => setOpen(p)}>
              {t('staff.review')}
            </button>
          </li>
        ))}
      </ul>
      {open ? (
        <ReviewDialog
          key={open.id}
          p={open}
          onClose={() => setOpen(null)}
          onDone={(m) => {
            setOpen(null);
            onDone(m);
            void qc.invalidateQueries({ queryKey: queueKey(kind) });
          }}
        />
      ) : null}
    </div>
  );
}

/** `/manage/payments`: donations and dues people reported paying, to mark received or reject with a reason. */
export function PaymentReviewPage() {
  const t = useT();
  const [kind, setKind] = useState<PaymentKind>('donation');
  const [done, setDone] = useState<string | null>(null);
  return (
    <StaffOnly allow="review">
      <div className="page stack-lg">
        <PageHeader title={t('staff.reviewPayments')} back="/sangathan" />
        <fieldset className="segmented" style={{ alignSelf: 'flex-start' }} aria-label={t('staff.reviewPayments')}>
          {(['donation', 'dues'] as const).map((k) => (
            <label key={k} className="segmented-item">
              <input type="radio" name="queue" checked={kind === k} onChange={() => (setKind(k), setDone(null))} />
              <span>{t(k === 'donation' ? 'donate.title' : 'staff.reviewDues')}</span>
            </label>
          ))}
        </fieldset>
        {done ? (
          <p className="notice notice-success" role="status">
            {done}
          </p>
        ) : null}
        <Queue key={kind} kind={kind} onDone={setDone} />
      </div>
    </StaffOnly>
  );
}
