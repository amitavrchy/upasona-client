'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api } from '@/lib/api';
import { pick } from '@/lib/i18n';
import { premiumStatusKey, signedOutPremium, type PremiumStatus } from '@/lib/premium';
import { Icon } from './icons';
import { useFormat, useLocale, useT } from './locale-provider';
import { useSession } from './session';
import { ErrorState, Loading, PageHeader } from './ui';

/** The caller's premium status (signed out: what premium includes, from the public settings). */
export function usePremium() {
  const { signedIn, checking } = useSession();
  return useQuery({
    queryKey: ['premium', signedIn ? 'me' : 'guest'],
    queryFn: async () => (signedIn ? api<PremiumStatus>('/me/premium') : signedOutPremium(await api<Record<string, unknown>>('/settings'))),
    enabled: !checking,
    staleTime: 60_000,
  });
}

function Benefits({ status }: { status: PremiumStatus }) {
  const locale = useLocale();
  if (!status.benefits.length) return null;
  return (
    <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
      {status.benefits.map((b, i) => (
        <li key={i} className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', gap: 12 }}>
          <span className="hub-icon" aria-hidden="true">
            <Icon name="premium" />
          </span>
          <span className="stack" style={{ gap: 2 }}>
            <strong>{pick(b.title, locale)}</strong>
            {b.body ? <span className="muted">{pick(b.body, locale)}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** What to do next: sign in, pay dues, or nothing. */
function NextStep({ status }: { status: PremiumStatus }) {
  const t = useT();
  const here = usePathname();
  if (status.reason === 'signed_out')
    return (
      <Link className="btn btn-primary" href={`/login?next=${encodeURIComponent(here ?? '/premium')}`}>
        {t('common.signIn')}
      </Link>
    );
  if (status.reason === 'staff' || status.reason === 'free_membership') return null;
  if (status.reason === 'not_member' || status.reason === 'membership_inactive')
    return (
      <Link className="btn btn-primary" href="/membership">
        {t('premium.join')}
      </Link>
    );
  return (
    <Link className={status.active ? 'btn' : 'btn btn-primary'} href="/membership/pay">
      {t('premium.payDues')}
    </Link>
  );
}

/** `/premium`: status, what premium includes, the month bundles and how to pay. */
export function PremiumPage() {
  const t = useT();
  const fmt = useFormat();
  const q = usePremium();
  const s = q.data;
  return (
    <div className="page">
      <PageHeader title={t('premium.title')} subtitle={t('premium.subtitle')} back="/more" />
      {q.isPending ? <Loading /> : null}
      <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      {s ? (
        <div className="stack-lg">
          <section className={`notice ${s.active ? 'notice-success' : ''}`} aria-live="polite">
            <div className="stack" style={{ gap: 8, alignItems: 'flex-start' }}>
              <strong>{s.active ? t('premium.statusOn') : t('premium.statusOff')}</strong>
              <span>{t(premiumStatusKey(s), { n: s.daysLeft ?? 0, grace: s.graceDays })}</span>
              {s.until && s.reason === 'member' ? <span className="muted">{t('premium.until', { date: fmt.date(s.until) })}</span> : null}
              <NextStep status={s} />
            </div>
          </section>
          <section className="card stack">
            <h2 className="eyebrow">{t('premium.includes')}</h2>
            <Benefits status={s} />
          </section>
          <section className="card stack">
            <h2 className="eyebrow">{t('premium.howTo')}</h2>
            <ol className="stack" style={{ margin: 0, paddingInlineStart: 20 }}>
              <li>{t('premium.step1')}</li>
              <li>{t('premium.step2')}</li>
              <li>{t('premium.step3', { grace: s.graceDays })}</li>
            </ol>
            {s.packages.length ? <p className="muted">{t('premium.packages', { list: s.packages.map((n) => fmt.number(n)).join(', ') })}</p> : null}
          </section>
        </div>
      ) : null}
    </div>
  );
}

/** Shown in place of a premium feature the caller can't open yet. */
export function PremiumLocked() {
  const t = useT();
  const q = usePremium();
  return (
    <div className="card stack" role="alert" style={{ alignItems: 'flex-start' }}>
      <div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
        <span className="hub-icon" aria-hidden="true">
          <Icon name="premium" />
        </span>
        <strong>{t('premium.locked')}</strong>
      </div>
      <p>{q.data ? t(premiumStatusKey(q.data), { n: q.data.daysLeft ?? 0, grace: q.data.graceDays }) : t('premium.lockedBody')}</p>
      {q.data ? <NextStep status={q.data} /> : null}
      <Link className="btn btn-sm" href="/premium">
        {t('premium.see')}
      </Link>
    </div>
  );
}
