'use client';

import Link from 'next/link';
import { pick } from '@/lib/i18n';
import type { PranayamType } from '@/lib/pranayam';
import { formatClock } from '@/lib/upasona';
import { Icon } from '../icons';
import { useIsOffline } from '../connectivity';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Empty, ErrorState, Loading, PageHeader, useHydrated } from '../ui';
import { useDeletePranayam, usePranayamHistory, usePranayamStats, usePranayamTypes } from './data';

export function PranayamHub() {
  const t = useT();
  const { signedIn } = useSession();
  return (
    <div className="page">
      <PageHeader title={t('pranayam.title')} subtitle={t('pranayam.subtitle')} back="/practice" />
      <div className="stack-lg">
        <TypeList />
        {signedIn ? (
          <>
            <PranayamStatsStrip />
            <RecentSessions />
          </>
        ) : null}
      </div>
    </div>
  );
}

function TypeList() {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const q = usePranayamTypes();
  if (!hydrated || q.isPending) return <Loading lines={3} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data.types.length) return <Empty />;
  return (
    <ul className="grid-cards" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
      {q.data.types.map((p) => (
        <li key={p.id}>
          <Link href={`/pranayam/${p.slug}`} className="card card-link stack" style={{ gap: 6, height: '100%' }}>
            <span className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <strong style={{ fontSize: '1.05rem' }}>{pick(p.name, locale)}</strong>
              <Icon name="chevron" size={18} className="muted" />
            </span>
            {p.summary ? <span className="muted small">{pick(p.summary, locale)}</span> : null}
            <span className="row" style={{ gap: 6 }}>
              <TechniqueChip type={p} />
              {p.warningLevel === 'strong' ? <span className="chip chip-warn">{t('pranayam.vigorous')}</span> : null}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function TechniqueChip({ type }: { type: PranayamType }) {
  const t = useT();
  const f = useFormat();
  const b = type.levels.find((l) => l.level === 'beginner') ?? type.levels[0];
  if (!b) return null;
  const text = type.technique === 'rapid' ? t('pranayam.strokes', { n: f.number(b.strokesPerRound ?? 0) }) : [b.inhale, b.holdIn, b.exhale, b.holdOut].map((n) => f.number(n)).join(' : ');
  return <span className="chip">{text}</span>;
}

function PranayamStatsStrip() {
  const t = useT();
  const f = useFormat();
  const hydrated = useHydrated();
  const q = usePranayamStats();
  if (!hydrated || q.isPending) return <Loading lines={1} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const s = q.data;
  return (
    <section aria-labelledby="p-stats-h" className="stack">
      <h2 id="p-stats-h" className="eyebrow">
        {t('upasona.progress')}
      </h2>
      <dl className="stat-grid">
        <div className="card stat">
          <dt className="muted small">{t('upasona.current')}</dt>
          <dd>{t('common.days', { n: f.number(s.currentStreak) })}</dd>
        </div>
        <div className="card stat">
          <dt className="muted small">{t('upasona.longest')}</dt>
          <dd>{t('common.days', { n: f.number(s.longestStreak) })}</dd>
        </div>
        <div className="card stat">
          <dt className="muted small">{t('pranayam.history')}</dt>
          <dd>{t('pranayam.total', { n: f.number(s.totalSessions) })}</dd>
        </div>
        <div className="card stat">
          <dt className="muted small">{t('pranayam.time')}</dt>
          <dd>{t('common.minutes', { n: f.number(s.totalMinutes) })}</dd>
        </div>
      </dl>
    </section>
  );
}

function RecentSessions() {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const offline = useIsOffline();
  const hydrated = useHydrated();
  const q = usePranayamHistory();
  const types = usePranayamTypes();
  const del = useDeletePranayam();
  const nameOf = (slug: string) => {
    const ty = types.data?.types.find((x) => x.slug === slug);
    return ty ? pick(ty.name, locale) : slug;
  };
  return (
    <section aria-labelledby="p-hist-h" className="stack">
      <h2 id="p-hist-h" className="eyebrow">
        {t('pranayam.recent')}
      </h2>
      {!hydrated || q.isPending ? (
        <Loading lines={2} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !q.data.sessions.length ? (
        <Empty>{t('pranayam.noSessions')}</Empty>
      ) : (
        <ul className="list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {q.data.sessions.map((s) => (
            <li key={s.id} className="list-item" style={{ justifyContent: 'space-between' }}>
              <span>
                <strong>{nameOf(s.typeSlug)}</strong>
                <span className="muted small" style={{ display: 'block' }}>
                  {f.date(s.startedAt, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · {t(`pranayam.level.${s.level}`)} · {formatClock(s.durationSeconds)}
                  {s.rounds ? ` · ${t('pranayam.roundsN', { n: f.number(s.rounds) })}` : ''}
                </span>
              </span>
              <button type="button" className="icon-btn" aria-label={t('common.delete')} disabled={offline || del.isPending} onClick={() => del.mutate(s.id)}>
                <Icon name="close" size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {del.error ? <ErrorState error={del.error} /> : null}
    </section>
  );
}
