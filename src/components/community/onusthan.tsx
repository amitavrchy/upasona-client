'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '@/lib/api';
import { countdown, formatMoney, owesContribution, toMinor, type CommunityEvent, type EventInvite, type EventUpdate, type MyInvite, type TimelineItem } from '@/lib/community';
import { INTL_TAG, pick } from '@/lib/i18n';
import { METHOD_NAMES, PAYMENT_METHODS, TRX_RE, needsTransactionId, type PaymentMethod } from '@/lib/membership';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Empty, ErrorState, Loading, PageHeader, RequireAuth, setFlash, useHydrated } from '../ui';
import { PaymentAccountList, today, useMembershipOptions } from './membership';

export const INVITES_KEY = ['events', 'invites'] as const;

function useMoney() {
  const locale = useLocale();
  return (minor: number, currency?: string | null) => formatMoney(minor, currency || 'BDT', INTL_TAG[locale]);
}

/** Days / hours / minutes until the start, refreshed every half minute (client clock only). */
function Countdown({ target }: { target: string }) {
  const t = useT();
  const f = useFormat();
  const hydrated = useHydrated();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  if (!hydrated) return null;
  const c = countdown(target, now);
  return (
    <div className="stack" style={{ gap: 4 }}>
      <span className="eyebrow">{t('events.startsIn')}</span>
      <span className="row" style={{ gap: 12 }} aria-live="off">
        {(['days', 'hours', 'minutes'] as const).map((k) => (
          <span key={k} className="stack" style={{ gap: 0, alignItems: 'center' }}>
            <strong style={{ fontSize: '1.4rem' }}>{f.number(c[k])}</strong>
            <span className="muted tiny">{t(`events.cd.${k}`)}</span>
          </span>
        ))}
      </span>
    </div>
  );
}

function ContributionLine({ invite, currency }: { invite: EventInvite; currency?: string | null }) {
  const t = useT();
  const money = useMoney();
  const amount = invite.contributionAmount ?? 0;
  if (amount <= 0) return null;
  const text =
    invite.contributionStatus === 'submitted'
      ? t('events.contributionSubmitted')
      : invite.contributionStatus === 'confirmed'
        ? t('events.contributionConfirmed')
        : invite.contributionStatus === 'waived'
          ? t('events.contributionWaived')
          : invite.contributionStatus === 'rejected'
            ? t('events.contributionRejected', { reason: invite.reviewNote || '—' })
            : t('events.contributionDue', { amount: money(amount, currency) });
  const tone = invite.contributionStatus === 'confirmed' || invite.contributionStatus === 'waived' ? 'chip-success' : invite.contributionStatus === 'rejected' ? 'chip-danger' : invite.contributionStatus === 'submitted' ? 'chip-warn' : 'chip-accent';
  return <span className={`chip ${tone}`} style={{ alignSelf: 'flex-start', whiteSpace: 'normal' }}>{text}</span>;
}

/** On an event page: the caller's invitation — answer it, see the contribution, pay it. */
export function InviteBox({ e, ended }: { e: CommunityEvent; ended: boolean }) {
  const t = useT();
  const locale = useLocale();
  const qc = useQueryClient();
  const i = e.myInvite!;
  const respond = useMutation({
    mutationFn: (status: 'accepted' | 'declined') => api(`/events/${e.id}/invite`, { method: 'PUT', body: { status } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['events'] }),
  });
  return (
    <section className="card stack invite-card" aria-labelledby="ev-inv-h">
      <h2 id="ev-inv-h" style={{ fontSize: '1.1rem' }}>
        {t('events.invited')}
      </h2>
      {!ended && !e.cancelledAt ? (
        <>
          <Countdown target={e.startsAt} />
          <div className="row" role="group" aria-label={t('events.invited')}>
            {(['accepted', 'declined'] as const).map((s) => (
              <button key={s} type="button" className={`btn btn-sm${i.status === s ? ' btn-primary' : ''}`} aria-pressed={i.status === s} disabled={respond.isPending} onClick={() => respond.mutate(s)}>
                {t(s === 'accepted' ? 'events.accept' : 'events.decline')}
              </button>
            ))}
          </div>
          {respond.error ? <ErrorState error={respond.error} /> : null}
        </>
      ) : null}
      {(i.contributionAmount ?? 0) > 0 ? (
        <div className="stack" style={{ gap: 6, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
          <span className="eyebrow">{t('events.contribution')}</span>
          <ContributionLine invite={i} currency={e.currency} />
          {e.contributionNote ? <p className="small muted">{pick(e.contributionNote, locale)}</p> : null}
          {owesContribution(i) && !e.cancelledAt ? (
            <Link href={`/events/${e.id}/contribute`} className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
              {t('events.contributionPay')}
            </Link>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

export function TimelineSection({ items }: { items: TimelineItem[] }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  return (
    <section className="stack" aria-labelledby="ev-tl-h">
      <h2 id="ev-tl-h" style={{ fontSize: '1.1rem' }}>
        {t('events.timeline')}
      </h2>
      <ol className="timeline">
        {items.map((x, n) => (
          <li key={n}>
            <span className="timeline-time">
              {x.date ? `${f.date(`${x.date}T12:00:00`, { day: 'numeric', month: 'short' })} · ` : ''}
              {x.time}
            </span>
            <strong>{pick(x.title, locale)}</strong>
            {x.description ? <span className="muted small">{pick(x.description, locale)}</span> : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function UpdatesSection({ updates }: { updates: EventUpdate[] }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  return (
    <section className="stack" aria-labelledby="ev-up-h">
      <h2 id="ev-up-h" style={{ fontSize: '1.1rem' }}>
        {t('events.updates')}
      </h2>
      {updates.map((u) => (
        <article key={u.id} className="card stack" style={{ gap: 6 }}>
          {u.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={u.imageUrl} alt="" className="temple-cover" loading="lazy" />
          ) : null}
          <span className="muted tiny">{f.date(u.createdAt, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          <p style={{ whiteSpace: 'pre-line', margin: 0 }}>{pick(u.body, locale)}</p>
        </article>
      ))}
    </section>
  );
}

/** Upcoming events the caller is invited to (Today page and My events). */
export function MyInvites({ limit, heading = true }: { limit?: number; heading?: boolean }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const { signedIn } = useSession();
  const q = useQuery({ queryKey: INVITES_KEY, queryFn: () => api<MyInvite[]>('/me/invites'), enabled: signedIn, staleTime: 60_000 });
  const list = (q.data ?? []).slice(0, limit);
  if (!list.length) return null;
  return (
    <section className="stack" aria-labelledby="my-inv-h">
      {heading ? (
        <h2 id="my-inv-h" style={{ fontSize: '1.1rem' }}>
          {t('events.myInvites')}
        </h2>
      ) : null}
      {list.map((i) => (
        <Link key={i.event.id} href={`/events/${i.event.id}`} className="card card-link stack invite-card" style={{ gap: 6 }}>
          <span className="row" style={{ gap: 6 }}>
            <span className="chip chip-accent">{t('events.invited')}</span>
            <span className="muted small">{t(`events.kind.${i.event.kind}`)}</span>
          </span>
          <strong style={{ fontSize: '1.1rem' }}>{pick(i.event.title, locale)}</strong>
          <span className="muted small">{[`${f.date(i.event.startsAt, { weekday: 'short', day: 'numeric', month: 'short' })}, ${f.time(i.event.startsAt)}`, i.event.venue].filter(Boolean).join(' · ')}</span>
          {i.needsContribution || i.invite.contributionStatus !== 'none' ? <ContributionLine invite={i.invite} currency={i.event.currency} /> : null}
        </Link>
      ))}
    </section>
  );
}

/** /events/[id]/contribute: send the invitation's contribution (manual mobile banking / bank / cash). */
export function ContributePage({ id }: { id: string }) {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('events.contributionPay')} back={`/events/${id}`} />
      <RequireAuth>
        <ContributeBody id={id} />
      </RequireAuth>
    </div>
  );
}

function ContributeBody({ id }: { id: string }) {
  const t = useT();
  const q = useQuery({ queryKey: ['events', 'one', id, true], queryFn: () => api<CommunityEvent>(`/events/${id}`) });
  const options = useMembershipOptions();
  if (q.isPending || options.isPending) return <Loading lines={4} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const e = q.data;
  if (!e.myInvite || !owesContribution(e.myInvite)) return <Empty>{t('events.contributionNothing')}</Empty>;
  return <ContributeForm e={e} accounts={options.data?.paymentAccounts ?? []} />;
}

function ContributeForm({ e, accounts }: { e: CommunityEvent; accounts: NonNullable<ReturnType<typeof useMembershipOptions>['data']>['paymentAccounts'] }) {
  const t = useT();
  const locale = useLocale();
  const money = useMoney();
  const router = useRouter();
  const qc = useQueryClient();
  const currency = e.currency || 'BDT';
  const expected = e.myInvite?.contributionAmount ?? 0;
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>(accounts[0]?.method ?? 'bkash');
  const [trx, setTrx] = useState('');
  const [payer, setPayer] = useState('');
  const [paidOn, setPaidOn] = useState(today());
  const minor = amount ? toMinor(Number(amount), currency) : expected;
  const trxOk = !needsTransactionId(method) || TRX_RE.test(trx.trim());
  const valid = Number.isFinite(minor) && minor > 0 && trxOk;
  const submit = useMutation({
    mutationFn: () => api(`/events/${e.id}/contribution`, { method: 'POST', body: { amount: minor, method, transactionId: trx.trim() || undefined, payerAccount: payer.trim() || undefined, paidOn } }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['events'] });
      setFlash('events.contributionSent');
      router.push(`/events/${e.id}`);
    },
  });
  const onSubmit = (ev: FormEvent) => {
    ev.preventDefault();
    if (valid) submit.mutate();
  };
  return (
    <form className="stack-lg" onSubmit={onSubmit}>
      <section className="card stack" style={{ gap: 4 }}>
        <strong>{pick(e.title, locale)}</strong>
        <span>{t('events.contributionDue', { amount: money(expected, currency) })}</span>
        {e.contributionNote ? <span className="muted small">{pick(e.contributionNote, locale)}</span> : null}
      </section>
      <PaymentAccountList accounts={accounts} steps={t('pay.steps')} none={t('pay.whereNone')} onPick={setMethod} />
      <section className="card stack">
        <label className="field">
          <span>{t('pay.method')}</span>
          <select className="select" value={method} onChange={(ev) => setMethod(ev.target.value as PaymentMethod)}>
            {PAYMENT_METHODS.map((x) => (
              <option key={x} value={x}>
                {METHOD_NAMES[x]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t('pay.amount')}</span>
          <input className="input" type="number" inputMode="decimal" min={1} step={0.01} value={amount} placeholder={String(expected / 100)} onChange={(ev) => setAmount(ev.target.value)} />
          <span className="muted tiny">{t('pay.expected', { amount: money(expected, currency) })}</span>
        </label>
        {needsTransactionId(method) || trx ? (
          <label className="field">
            <span>{t('pay.trx')}</span>
            <input className="input mono" required={needsTransactionId(method)} value={trx} onChange={(ev) => setTrx(ev.target.value.toUpperCase())} autoCapitalize="characters" autoComplete="off" spellCheck={false} aria-invalid={!!trx && !TRX_RE.test(trx.trim())} />
            <span className="muted tiny">{t('pay.trxHelp')}</span>
          </label>
        ) : null}
        <label className="field">
          <span>{t('pay.payer')}</span>
          <input className="input" type="tel" value={payer} onChange={(ev) => setPayer(ev.target.value)} maxLength={60} />
        </label>
        <label className="field">
          <span>{t('pay.paidOn')}</span>
          <input className="input" type="date" required value={paidOn} max={today()} onChange={(ev) => setPaidOn(ev.target.value)} />
        </label>
        {submit.error ? <ErrorState error={submit.error} /> : null}
        <button type="submit" className="btn btn-primary" disabled={!valid || submit.isPending}>
          {t('pay.submit')}
        </button>
      </section>
    </form>
  );
}
