'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { dailyTarget, todayValue, toggle, type Day, type LimbInfo, type Targets, type TimerLimb } from '@/lib/ashtanga';
import { pick } from '@/lib/i18n';
import { formatClock } from '@/lib/upasona';
import { Icon } from '../icons';
import { useIsOffline } from '../connectivity';
import { useFormat, useLocale, useT } from '../locale-provider';
import { ErrorState, Loading, PageHeader, RequireAuth, useHydrated } from '../ui';
import { useAddTimer, useCounters, useDay, useLimbs, usePrompt, useSaveDay } from './data';
import { BalanceRadar } from './radar';

export function AshtangaPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader
        title={t('ashtanga.title')}
        subtitle={t('ashtanga.subtitle')}
        back="/practice"
        actions={
          <Link href="/ashtanga/journal" className="btn btn-sm">
            {t('ashtanga.journal')}
          </Link>
        }
      />
      <RequireAuth>
        <Today />
      </RequireAuth>
    </div>
  );
}

function Today() {
  const t = useT();
  const f = useFormat();
  const hydrated = useHydrated();
  const counters = useCounters();
  const limbs = useLimbs();
  const date = counters.data?.today;
  const day = useDay(date);
  if (!hydrated || counters.isPending || limbs.isPending || (date && day.isPending)) return <Loading lines={5} />;
  const error = counters.error ?? limbs.error ?? day.error;
  if (error || !date || !day.data || !limbs.data)
    return (
      <ErrorState
        error={error}
        onRetry={() => {
          void counters.refetch();
          void limbs.refetch();
          void day.refetch();
        }}
      />
    );
  const streak = counters.data!.overallStreak;
  return (
    <div className="stack-lg">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <p className="eyebrow">{f.date(`${date}T12:00:00Z`, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}</p>
        <span className="chip chip-accent">
          {t('ashtanga.streak')}: {t('common.days', { n: f.number(streak.current) })}
        </span>
      </div>
      <PromptCard />
      <section aria-labelledby="limbs-h" className="stack">
        <h2 id="limbs-h" className="eyebrow">
          {t('ashtanga.today')}
        </h2>
        {limbs.data.limbs.map((l) => (
          <LimbCard key={l.limb} info={l} day={day.data!} date={date} targets={limbs.data!.targets} streak={counters.data!.limbs.find((c) => c.limb === l.limb)?.streak ?? 0} />
        ))}
      </section>
      <BalanceRadar />
    </div>
  );
}

function PromptCard() {
  const t = useT();
  const locale = useLocale();
  const q = usePrompt();
  if (!q.data) return null;
  return (
    <aside className="card-flat stack" style={{ gap: 8 }} aria-labelledby="prompt-h">
      <h2 id="prompt-h" className="eyebrow">
        {t('ashtanga.prompt')}
      </h2>
      <p style={{ fontSize: '1.05rem' }}>{pick(q.data.text, locale)}</p>
      <Link href={`/ashtanga/journal?prompt=${q.data.id}&limb=${q.data.limb}`} className="btn btn-sm" style={{ alignSelf: 'flex-start' }}>
        {t('ashtanga.write')}
      </Link>
    </aside>
  );
}

function LimbCard({ info, day, date, targets, streak }: { info: LimbInfo; day: Day; date: string; targets: Targets; streak: number }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const value = todayValue(day, info.limb);
  const target = dailyTarget(targets, info.limb, info.items.length || 5);
  const done = value >= target;
  const id = `limb-${info.limb}`;
  return (
    <details className="card limb-card">
      <summary aria-describedby={`${id}-status`}>
        <span className="limb-head">
          <span>
            <strong>{pick(info.name, locale)}</strong>{' '}
            <span lang="sa" className="muted small">
              {info.sanskrit}
            </span>
          </span>
          <span id={`${id}-status`} className={`chip${done ? ' chip-success' : ''}`}>
            {done ? '✓ ' : ''}
            {f.number(value)} / {f.number(target)}
          </span>
        </span>
        {info.summary ? <span className="muted small">{pick(info.summary, locale)}</span> : null}
        <span className="progress" style={{ marginTop: 6 }} aria-hidden="true">
          <span style={{ width: `${Math.min(1, target ? value / target : 0) * 100}%` }} />
        </span>
      </summary>
      <div className="stack" style={{ marginTop: 12 }}>
        {info.description ? <p className="small">{pick(info.description, locale)}</p> : null}
        <LimbPractice info={info} day={day} date={date} />
        {streak ? <p className="muted tiny">{t('ashtanga.limbStreak', { n: f.number(streak) })}</p> : null}
      </div>
    </details>
  );
}

function LimbPractice({ info, day, date }: { info: LimbInfo; day: Day; date: string }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const offline = useIsOffline();
  const save = useSaveDay(date);
  const error = save.error ? <ErrorState error={save.error} /> : null;
  switch (info.practice) {
    case 'checklist': {
      const key = info.limb as 'yama' | 'niyama';
      return (
        <fieldset style={{ border: 0, padding: 0, margin: 0 }} disabled={offline}>
          <legend className="sr-only">{pick(info.name, locale)}</legend>
          {info.items.map((item) => (
            <label key={item.id} className="check">
              <input type="checkbox" checked={day[key].includes(item.key)} onChange={() => save.mutate({ [key]: toggle(day[key], item.key) })} />
              <span>{pick(item.name, locale)}</span>
            </label>
          ))}
          {error}
        </fieldset>
      );
    }
    case 'duration':
      return (
        <div className="stack">
          <div className="row">
            <span className="small">{t('ashtanga.asanaMinutes')}</span>
            <button type="button" className="icon-btn" aria-label={t('ashtanga.less')} disabled={offline || day.asanaMinutes <= 0} onClick={() => save.mutate({ asanaMinutes: Math.max(0, day.asanaMinutes - 5) })}>
              −
            </button>
            <strong aria-live="polite">{t('common.minutes', { n: f.number(day.asanaMinutes) })}</strong>
            <button type="button" className="icon-btn" aria-label={t('ashtanga.more')} disabled={offline} onClick={() => save.mutate({ asanaMinutes: day.asanaMinutes + 5 })}>
              +
            </button>
          </div>
          <LimbTimer limb="asana" date={date} />
          {error}
        </div>
      );
    case 'auto':
      return (
        <div className="stack">
          <p className="small">{t('ashtanga.pranayamaAuto', { n: f.number(day.pranayamaMinutes) })}</p>
          <Link href="/pranayam" className="btn btn-sm" style={{ alignSelf: 'flex-start' }}>
            {t('pranayam.title')}
          </Link>
        </div>
      );
    case 'timer':
      return <LimbTimer limb={info.limb as TimerLimb} date={date} />;
    case 'reflection':
      return (
        <div className="stack">
          <label className="check">
            <input type="checkbox" checked={day.samadhiReflected} disabled={offline} onChange={(e) => save.mutate({ samadhiReflected: e.target.checked })} />
            <span>{t('ashtanga.reflected')}</span>
          </label>
          <Link href="/ashtanga/journal?limb=samadhi" className="btn btn-sm" style={{ alignSelf: 'flex-start' }}>
            {t('ashtanga.newEntry')}
          </Link>
          {error}
        </div>
      );
  }
}

/** Stopwatch for a limb; stopping adds the time to today on the server. */
function LimbTimer({ limb, date }: { limb: TimerLimb; date: string }) {
  const t = useT();
  const offline = useIsOffline();
  const add = useAddTimer(date);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [startedAt]);
  const elapsed = startedAt === null ? 0 : Math.max(0, (now - startedAt) / 1000);
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="row">
        {startedAt === null ? (
          <button
            type="button"
            className="btn btn-sm"
            disabled={offline || add.isPending}
            onClick={() => {
              const n = Date.now();
              setNow(n);
              setStartedAt(n);
            }}
          >
            <Icon name="today" size={18} />
            {t('ashtanga.timer')}
          </button>
        ) : (
          <>
            <span className="timer" style={{ fontSize: '1.6rem' }} role="timer">
              {formatClock(elapsed)}
            </span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                const seconds = Math.round(elapsed);
                setStartedAt(null);
                if (seconds >= 1) add.mutate({ limb, seconds });
              }}
            >
              {t('ashtanga.stopTimer')}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStartedAt(null)}>
              {t('common.cancel')}
            </button>
          </>
        )}
      </div>
      {add.isSuccess ? (
        <p className="muted small" role="status">
          {t('common.saved')}
        </p>
      ) : null}
      {add.error ? <ErrorState error={add.error} /> : null}
    </div>
  );
}
