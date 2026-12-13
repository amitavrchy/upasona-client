'use client';

import Link from 'next/link';
import { Icon } from '../icons';
import { useFormat, useT } from '../locale-provider';
import { useSession } from '../session';
import { ErrorState, Loading, PageHeader, useHydrated } from '../ui';
import { useStats } from './data';
import { TodaySlots } from './today-slots';

export function StatsStrip() {
  const t = useT();
  const f = useFormat();
  const q = useStats();
  const hydrated = useHydrated();
  if (!hydrated || q.isPending) return <Loading lines={1} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const s = q.data;
  const items = [
    { label: t('upasona.current'), value: t('common.days', { n: f.number(s.currentStreak) }) },
    { label: t('upasona.longest'), value: t('common.days', { n: f.number(s.longestStreak) }) },
    { label: t('upasona.fullDay'), value: t('common.days', { n: f.number(s.fullDayStreak.current) }) },
    { label: t('upasona.thisMonth'), value: `${f.number(Math.round(s.thisMonth.completionRate * 100))}%` },
  ];
  return (
    <section aria-labelledby="stats-h" className="stack">
      <h2 id="stats-h" className="eyebrow">
        {t('upasona.progress')}
      </h2>
      <dl className="stat-grid">
        {items.map((i) => (
          <div key={i.label} className="card stat">
            <dt className="muted small">{i.label}</dt>
            <dd>{i.value}</dd>
          </div>
        ))}
      </dl>
      <p className="muted small">
        {t('upasona.minutesTotal', { n: f.number(s.totalMinutes) })} · {t('upasona.sessionsTotal', { n: f.number(s.totalSessions) })}
      </p>
    </section>
  );
}

export function UpasonaHub() {
  const t = useT();
  const { signedIn } = useSession();
  return (
    <div className="page">
      <PageHeader title={t('upasona.title')} subtitle={t('upasona.subtitle')} back="/practice" />
      <div className="stack-lg">
        <TodaySlots />
        {signedIn ? (
          <>
            <StatsStrip />
            <nav className="list" aria-label={t('upasona.title')}>
              <Link href="/upasona/history" className="list-item">
                <Icon name="calendar" />
                <span style={{ flex: 1 }}>{t('upasona.history')}</span>
                <Icon name="chevron" size={18} />
              </Link>
              <Link href="/upasona/settings" className="list-item">
                <Icon name="settings" />
                <span style={{ flex: 1 }}>{t('upasona.settings')}</span>
                <Icon name="chevron" size={18} />
              </Link>
            </nav>
          </>
        ) : null}
      </div>
    </div>
  );
}
