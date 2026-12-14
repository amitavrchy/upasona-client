'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/api';
import { formatMoney, toMinor } from '@/lib/community';
import { INTL_TAG, pick } from '@/lib/i18n';
import {
  METHOD_NAMES,
  PAYMENT_METHODS,
  TRX_RE,
  needsTransactionId,
  owedNow,
  payableMonths,
  periodLabel,
  type Appeal,
  type MembershipOptions,
  type MyMembership,
  type PaymentMethod,
} from '@/lib/membership';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Empty, ErrorState, Loading, PageHeader, RequireAuth, setFlash, useHydrated } from '../ui';

const MINE_KEY = ['membership', 'mine'] as const;

function useMoney() {
  const locale = useLocale();
  return (minor: number, currency: string) => formatMoney(minor, currency, INTL_TAG[locale]);
}

function useMonth() {
  const locale = useLocale();
  return (period: string, month: 'long' | 'short' = 'long') => periodLabel(period, INTL_TAG[locale], month);
}

export function useMembershipOptions() {
  return useQuery({ queryKey: ['membership', 'options'], queryFn: () => api<MembershipOptions>('/membership/options'), staleTime: 5 * 60_000 });
}

function useMine() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: MINE_KEY, queryFn: () => api<MyMembership>('/me/membership'), enabled: signedIn });
}

// ---------- membership home ----------

export function MembershipPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('member.title')} subtitle={t('member.subtitle')} back="/more" />
      <RequireAuth>
        <MembershipBody />
      </RequireAuth>
    </div>
  );
}

function MembershipBody() {
  const q = useMine();
  const hydrated = useHydrated();
  if (!hydrated || q.isPending) return <Loading lines={5} />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const m = q.data.membership;
  if (!m || m.status === 'rejected' || (m.status === 'cancelled' && !m.memberNo)) return <ApplyForm previous={m} />;
  if (m.status === 'pending') return <Pending />;
  return <Member data={q.data} />;
}

function Pending() {
  const t = useT();
  const qc = useQueryClient();
  const withdraw = useMutation({
    mutationFn: () => api('/me/membership/withdraw', { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: MINE_KEY }),
  });
  return (
    <div className="card stack" role="status">
      <strong>{t('member.pending')}</strong>
      <button type="button" className="btn btn-sm" style={{ justifySelf: 'start' }} disabled={withdraw.isPending} onClick={() => withdraw.mutate()}>
        {t('member.withdraw')}
      </button>
      {withdraw.error ? <ErrorState error={withdraw.error} /> : null}
    </div>
  );
}

function ApplyForm({ previous }: { previous: MyMembership['membership'] }) {
  const t = useT();
  const locale = useLocale();
  const money = useMoney();
  const qc = useQueryClient();
  const { user } = useSession();
  const o = useMembershipOptions();
  const open = o.data?.tiers.filter((x) => x.openForApplication) ?? [];
  const [tierId, setTierId] = useState('');
  const [v, setV] = useState({ fullName: previous?.fullName ?? user?.name ?? '', phone: previous?.phone ?? user?.phone ?? '', address: '', note: '' });
  const chosen = open.find((x) => x.id === tierId) ?? open[0];
  const apply = useMutation({
    mutationFn: () =>
      api('/me/membership/apply', {
        method: 'POST',
        body: { tierId: chosen!.id, fullName: v.fullName.trim(), phone: v.phone.trim() || undefined, address: v.address.trim() || undefined, note: v.note.trim() || undefined },
      }),
    onSuccess: () => {
      setFlash('member.applied');
      void qc.invalidateQueries({ queryKey: MINE_KEY });
    },
  });
  if (o.isPending) return <Loading lines={4} />;
  if (o.error || !o.data) return <ErrorState error={o.error} onRetry={() => void o.refetch()} />;
  if (!o.data.applicationsOpen || !open.length) return <Empty>{t('member.closed')}</Empty>;
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (chosen && v.fullName.trim().length >= 2) apply.mutate();
  };
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value }));
  return (
    <form className="stack-lg" onSubmit={onSubmit} aria-labelledby="mb-apply-h">
      {previous?.status === 'rejected' ? (
        <p className="notice">
          {t('member.rejected')} {previous.statusReason}
        </p>
      ) : null}
      <section className="stack">
        <h2 id="mb-apply-h">{previous ? t('member.applyAgain') : t('member.apply')}</h2>
        <p className="muted small">{t('member.applyIntro')}</p>
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="small">{t('member.type')}</legend>
          {open.map((x) => (
            <label key={x.id} className="card row" style={{ gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
              <input type="radio" name="mb-tier" checked={chosen?.id === x.id} onChange={() => setTierId(x.id)} />
              <span className="stack" style={{ gap: 2 }}>
                <strong>{pick(x.name, locale)}</strong>
                <span className="small">{x.monthlyFee ? t('member.perMonth', { amount: money(x.monthlyFee, x.currency) }) : t('member.noDues')}</span>
                {x.description ? <span className="muted small">{pick(x.description, locale)}</span> : null}
              </span>
            </label>
          ))}
        </fieldset>
      </section>
      <section className="card stack">
        <label className="field">
          <span>{t('member.fullName')}</span>
          <input className="input" required minLength={2} maxLength={120} value={v.fullName} onChange={set('fullName')} autoComplete="name" />
        </label>
        <label className="field">
          <span>{t('member.phone')}</span>
          <input className="input" type="tel" value={v.phone} onChange={set('phone')} autoComplete="tel" pattern="\+?[0-9 ()\-]{6,20}" />
        </label>
        <label className="field">
          <span>{t('member.address')}</span>
          <input className="input" maxLength={300} value={v.address} onChange={set('address')} autoComplete="street-address" />
        </label>
        <label className="field">
          <span>{t('member.note')}</span>
          <textarea className="input" rows={3} maxLength={1000} value={v.note} onChange={set('note')} />
        </label>
        {apply.error ? <ErrorState error={apply.error} /> : null}
        <button type="submit" className="btn btn-primary" disabled={apply.isPending || v.fullName.trim().length < 2}>
          {t('member.submit')}
        </button>
      </section>
    </form>
  );
}

function Member({ data }: { data: MyMembership }) {
  const t = useT();
  const locale = useLocale();
  const f = useFormat();
  const money = useMoney();
  const month = useMonth();
  const o = useMembershipOptions();
  const m = data.membership!;
  const s = data.summary!;
  const canPay = ['active', 'suspended'].includes(m.status);
  return (
    <div className="stack-lg">
      <section className="card stack member-card" aria-label={t('member.card')}>
        <span className="eyebrow">{t('member.card')}</span>
        <strong style={{ fontSize: '1.25rem' }}>{m.fullName}</strong>
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          {m.memberNo ? (
            <span className="chip">
              {t('member.no')} {m.memberNo}
            </span>
          ) : null}
          <span className="chip">{m.tier ? pick(m.tier.name, locale) : ''}</span>
          {m.role ? <span className="chip chip-accent">{pick(m.role.name, locale)}</span> : null}
          <span className="chip">{t(`member.status.${m.status}`)}</span>
        </div>
        {m.approvedAt ? <span className="muted small">{t('member.since', { date: f.date(m.approvedAt) })}</span> : null}
        {m.status === 'suspended' || m.status === 'cancelled' ? (
          <p className="notice">
            {t(m.status === 'suspended' ? 'member.suspended' : 'member.cancelled')} {m.statusReason}
          </p>
        ) : null}
      </section>

      <section className="card stack" aria-labelledby="mb-dues-h">
        <h2 id="mb-dues-h" className="eyebrow">
          {t('member.owed')}
        </h2>
        {s.owedMonths ? (
          <strong style={{ fontSize: '1.4rem' }}>
            {money(s.owedAmount, m.currency)} <span className="muted small">· {t('member.owedMonths', { n: f.number(s.owedMonths) })}</span>
          </strong>
        ) : (
          <strong>{t('member.allPaid')}</strong>
        )}
        {s.paidThrough ? <span className="small">{t('member.paidThrough', { month: month(s.paidThrough) })}</span> : null}
        {s.pendingPayments ? <span className="small">{t('member.awaiting', { amount: money(s.pendingAmount, m.currency) })}</span> : null}
        <span className="muted small">
          {m.monthlyFee ? t('member.monthlyFee', { amount: money(m.monthlyFee, m.currency) }) : t('member.noDues')}
          {o.data && m.monthlyFee ? ` · ${t('member.dueBy', { day: f.number(o.data.dueDay) })}` : ''}
        </span>
        {canPay && m.monthlyFee ? (
          <Link href="/membership/pay" className="btn btn-primary" style={{ justifySelf: 'start' }}>
            {t('member.pay')}
          </Link>
        ) : null}
      </section>

      {data.payments?.length ? (
        <section className="stack" aria-labelledby="mb-pay-h">
          <h2 id="mb-pay-h" className="eyebrow">
            {t('member.payments')}
          </h2>
          <ul className="list">
            {data.payments.map((p) => (
              <li key={p.id} className="list-item" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <span className="stack" style={{ gap: 2 }}>
                  <strong>{money(p.amount, p.currency)}</strong>
                  <span className="muted small">
                    {p.periods.map((x) => month(x, 'short')).join(', ')} · {METHOD_NAMES[p.method]}
                    {p.transactionId ? ` · ${p.transactionId}` : ''}
                  </span>
                  {p.status === 'rejected' && p.reviewNote ? <span className="small">{p.reviewNote}</span> : null}
                </span>
                <span className="row" style={{ gap: 8 }}>
                  <span className={`chip${p.status === 'verified' ? ' chip-accent' : ''}`}>{t(`member.payStatus.${p.status}`)}</span>
                  {p.status === 'verified' && p.receiptNo ? (
                    <a className="small" href={`/api/proxy/me/membership/payments/${p.id}/receipt`} download={`${p.receiptNo}.pdf`}>
                      {t('member.receipt')}
                    </a>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data.dues?.length ? (
        <section className="stack" aria-labelledby="mb-months-h">
          <h2 id="mb-months-h" className="eyebrow">
            {t('member.dues')}
          </h2>
          <ul className="list">
            {data.dues.map((d) => (
              <li key={d.id} className="list-item" style={{ justifyContent: 'space-between' }}>
                <span>{month(d.period)}</span>
                <span className="row" style={{ gap: 8 }}>
                  <span className="small">{money(d.amount, d.currency)}</span>
                  <span className={`chip${d.status === 'paid' ? ' chip-accent' : ''}`}>{t(`member.due.${d.status}`)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

// ---------- paying dues ----------

export function PayDuesPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('pay.title')} back="/membership" />
      <RequireAuth>
        <PayBody />
      </RequireAuth>
    </div>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

function PayBody() {
  const t = useT();
  const q = useMine();
  const o = useMembershipOptions();
  const hydrated = useHydrated();
  if (!hydrated || q.isPending || o.isPending) return <Loading lines={5} />;
  if (q.error || o.error || !q.data || !o.data) return <ErrorState error={q.error ?? o.error} onRetry={() => void q.refetch()} />;
  const m = q.data.membership;
  if (!m || !['active', 'suspended'].includes(m.status)) return <Empty>{t('pay.only')}</Empty>;
  return <PayForm data={q.data} options={o.data} />;
}

function PayForm({ data, options }: { data: MyMembership; options: MembershipOptions }) {
  const t = useT();
  const locale = useLocale();
  const money = useMoney();
  const month = useMonth();
  const router = useRouter();
  const qc = useQueryClient();
  const m = data.membership!;
  const months = payableMonths(m, data.dues ?? [], data.payments ?? [], data.summary?.currentPeriod ?? options.currentPeriod, options.maxAdvanceMonths);
  const owed = owedNow(months).map((x) => x.period);
  const [periods, setPeriods] = useState<string[]>(owed.length ? owed : months.slice(0, 1).map((x) => x.period));
  const expected = months.filter((x) => periods.includes(x.period)).reduce((n, x) => n + x.amount, 0);
  const [amount, setAmount] = useState('');
  const accounts = options.paymentAccounts;
  const [method, setMethod] = useState<PaymentMethod>(accounts[0]?.method ?? 'bkash');
  const [trx, setTrx] = useState('');
  const [payer, setPayer] = useState('');
  const [paidOn, setPaidOn] = useState(today());
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState<number | null>(null);
  const minor = amount ? toMinor(Number(amount), m.currency) : expected;
  const trxOk = !needsTransactionId(method) || TRX_RE.test(trx.trim());
  const valid = periods.length > 0 && Number.isFinite(minor) && minor > 0 && trxOk;
  const submit = useMutation({
    mutationFn: () =>
      api('/me/membership/payments', {
        method: 'POST',
        body: { amount: minor, method, transactionId: trx.trim() || undefined, payerAccount: payer.trim() || undefined, paidOn, periods, note: note.trim() || undefined },
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: MINE_KEY });
      setFlash('pay.sent');
      router.push('/membership');
    },
  });
  if (!months.length) return <Empty>{t('pay.nothing')}</Empty>;
  const toggle = (p: string) => setPeriods((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p].sort()));
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (valid) submit.mutate();
  };
  return (
    <form className="stack-lg" onSubmit={onSubmit}>
      <section className="card stack" aria-labelledby="pay-where-h">
        <h2 id="pay-where-h" className="eyebrow">
          {t('pay.where')}
        </h2>
        {accounts.length ? (
          <>
            <p className="small">{t('pay.steps')}</p>
            <ul className="list">
              {accounts.map((a, i) => (
                <li key={i} className="list-item" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  <span className="stack" style={{ gap: 2 }}>
                    <strong>{a.label}</strong>
                    <span>
                      <span className="mono">{a.account}</span>
                      {a.accountType ? <span className="muted small"> · {a.accountType}</span> : null}
                    </span>
                    {a.instructions ? <span className="muted small">{pick(a.instructions, locale)}</span> : null}
                  </span>
                  {a.account ? (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        void navigator.clipboard?.writeText(a.account).then(() => setCopied(i));
                        setMethod(a.method);
                      }}
                    >
                      {copied === i ? t('pay.copied') : t('pay.copy')}
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="muted small">{t('pay.whereNone')}</p>
        )}
      </section>

      <fieldset className="card stack" style={{ margin: 0 }}>
        <legend className="eyebrow">{t('pay.months')}</legend>
        {months.map((x) => (
          <label key={x.period} className="check">
            <input type="checkbox" checked={periods.includes(x.period)} onChange={() => toggle(x.period)} />
            <span>
              {month(x.period)} · {money(x.amount, m.currency)}
              {x.owed ? '' : <span className="muted small"> ({t('pay.ahead')})</span>}
            </span>
          </label>
        ))}
      </fieldset>

      <section className="card stack">
        <label className="field">
          <span>{t('pay.method')}</span>
          <select className="select" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            {PAYMENT_METHODS.map((x) => (
              <option key={x} value={x}>
                {METHOD_NAMES[x]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t('pay.amount')}</span>
          <input className="input" type="number" inputMode="decimal" min={1} step={0.01} value={amount} placeholder={String(expected / 100)} onChange={(e) => setAmount(e.target.value)} />
          <span className="muted tiny">{t('pay.expected', { amount: money(expected, m.currency) })}</span>
        </label>
        {needsTransactionId(method) || trx ? (
          <label className="field">
            <span>{t('pay.trx')}</span>
            <input
              className="input mono"
              required={needsTransactionId(method)}
              value={trx}
              onChange={(e) => setTrx(e.target.value.toUpperCase())}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={!!trx && !TRX_RE.test(trx.trim())}
              aria-describedby="pay-trx-help"
            />
            <span id="pay-trx-help" className="muted tiny">
              {t('pay.trxHelp')}
            </span>
          </label>
        ) : null}
        <label className="field">
          <span>{t('pay.payer')}</span>
          <input className="input" type="tel" value={payer} onChange={(e) => setPayer(e.target.value)} maxLength={60} />
        </label>
        <label className="field">
          <span>{t('pay.paidOn')}</span>
          <input className="input" type="date" required value={paidOn} max={today()} onChange={(e) => setPaidOn(e.target.value)} />
        </label>
        <label className="field">
          <span>{t('pay.note')}</span>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
        </label>
        {submit.error ? <ErrorState error={submit.error} /> : null}
        <button type="submit" className="btn btn-primary" disabled={!valid || submit.isPending}>
          {t('pay.submit')}
        </button>
      </section>
    </form>
  );
}

// ---------- donation appeals ----------

export function AppealList() {
  const t = useT();
  const locale = useLocale();
  const f = useFormat();
  const { signedIn } = useSession();
  const hydrated = useHydrated();
  const q = useQuery({ queryKey: ['donations', 'appeals', signedIn], queryFn: () => api<Appeal[]>('/donations/appeals'), staleTime: 5 * 60_000 });
  if (!hydrated || !q.data?.length) return null;
  return (
    <section className="stack" aria-labelledby="ap-list-h">
      <h2 id="ap-list-h" className="eyebrow">
        {t('appeal.recent')}
      </h2>
      <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {q.data.map((a) => (
          <li key={a.id}>
            <Link href={`/donate/appeals/${a.id}`} className="card stack" style={{ textDecoration: 'none', color: 'inherit', gap: 4 }}>
              <strong>{pick(a.title, locale)}</strong>
              <span className="muted small" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                {pick(a.message, locale)}
              </span>
              {a.deadline ? <span className="small">{t('appeal.deadline', { date: f.date(a.deadline) })}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AppealPage({ id }: { id: string }) {
  const t = useT();
  const locale = useLocale();
  const f = useFormat();
  const money = useMoney();
  const hydrated = useHydrated();
  const { signedIn } = useSession();
  const q = useQuery({ queryKey: ['donations', 'appeal', id, signedIn], queryFn: () => api<Appeal>(`/donations/appeals/${id}`) });
  const a = hydrated ? q.data : undefined;
  return (
    <div className="page">
      <PageHeader title={a ? pick(a.title, locale) : t('appeal.title')} back="/donate" />
      {!a && (!hydrated || q.isPending) ? (
        <Loading lines={4} />
      ) : q.error || !a ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <article className="stack-lg">
          <p style={{ whiteSpace: 'pre-line' }}>{pick(a.message, locale)}</p>
          <div className="stack" style={{ gap: 4 }}>
            {a.suggestedAmount ? <span>{t('appeal.suggested', { amount: money(a.suggestedAmount, a.currency) })}</span> : null}
            {a.deadline ? <span className="small">{t('appeal.deadline', { date: f.date(a.deadline) })}</span> : null}
            {a.sentAt ? <span className="muted small">{f.date(a.sentAt)}</span> : null}
          </div>
          {a.campaign ? (
            <Link href={`/donate/${a.campaign.slug}`} className="btn btn-primary" style={{ justifySelf: 'start' }}>
              {t('appeal.give')} · {pick(a.campaign.title, locale)}
            </Link>
          ) : (
            <p className="notice">{t('appeal.noCampaign')}</p>
          )}
        </article>
      )}
    </div>
  );
}
