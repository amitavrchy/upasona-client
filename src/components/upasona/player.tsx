'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { pick, type Locale } from '@/lib/i18n';
import { formatClock, type Slot, type UpasonaSession } from '@/lib/upasona';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Empty, ErrorState, Loading, PageHeader, useHydrated } from '../ui';
import { useLogSlot, useToday } from './data';

/** Elapsed-time stopwatch that survives re-renders and tab sleeps (based on timestamps). */
function useStopwatch() {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [banked, setBanked] = useState(0);
  const [, tick] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(id);
  }, [startedAt]);
  // eslint-disable-next-line react-hooks/purity -- the clock is read on purpose; the interval re-renders it
  const elapsed = banked + (startedAt === null ? 0 : (Date.now() - startedAt) / 1000);
  return {
    elapsed,
    running: startedAt !== null,
    start: () => setStartedAt(Date.now()),
    pause: () => {
      if (startedAt === null) return;
      setBanked((b) => b + (Date.now() - startedAt) / 1000);
      setStartedAt(null);
    },
    reset: () => {
      setStartedAt(null);
      setBanked(0);
    },
  };
}

/** Keep the screen on while the timer runs (where supported). */
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: { release: () => Promise<void> } | null = null;
    let cancelled = false;
    (navigator as Navigator & { wakeLock: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock
      .request('screen')
      .then((l) => {
        if (cancelled) void l.release();
        else lock = l;
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      void lock?.release().catch(() => undefined);
    };
  }, [active]);
}

export function SessionPlayer({ slot }: { slot: Slot }) {
  const t = useT();
  const q = useToday();
  const hydrated = useHydrated();
  const s = q.data?.slots.find((x) => x.slot === slot);
  return (
    <div className="page">
      <PageHeader title={t(`slot.${slot}`)} back="/upasona" />
      {!hydrated || q.isPending ? <Loading lines={4} /> : q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : !s?.session ? <Empty>{t('state.none')}</Empty> : <Player key={s.session.id} date={q.data!.date} slot={slot} session={s.session} done={s.state === 'completed'} logId={s.log?.id} />}
    </div>
  );
}

function Player({ date, slot, session, done, logId }: { date: string; slot: Slot; session: UpasonaSession; done: boolean; logId?: string }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const { signedIn } = useSession();
  const watch = useStopwatch();
  const log = useLogSlot();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [audioSeconds, setAudioSeconds] = useState(0);
  const [completed, setCompleted] = useState(done);
  useWakeLock(watch.running);

  const target = session.durationSeconds ?? 0;
  const progress = target ? Math.min(1, watch.elapsed / target) : 0;

  const complete = () => {
    if (completed || !signedIn) return;
    watch.pause();
    const durationSeconds = Math.round(Math.max(watch.elapsed, audioSeconds));
    log.mutate({ date, slot, status: 'completed', sessionId: session.id, durationSeconds, logId }, { onSuccess: () => setCompleted(true) });
  };

  return (
    <article className="stack-lg">
      <header className="stack" style={{ gap: 4 }}>
        <h2 style={{ fontSize: '1.3rem' }}>{pick(session.title, locale)}</h2>
        {target ? <p className="muted small">{t('common.minutes', { n: f.number(Math.round(target / 60)) })}</p> : null}
      </header>

      {session.audioUrl ? (
        <section className="card stack" aria-label={t('upasona.audio')}>
          <audio
            ref={audioRef}
            controls
            preload="metadata"
            src={session.audioUrl}
            style={{ width: '100%' }}
            onPlay={() => !watch.running && watch.start()}
            onEnded={(e) => {
              setAudioSeconds(e.currentTarget.duration || 0);
              complete();
            }}
          />
          {signedIn ? <p className="muted tiny">{t('upasona.autoMark')}</p> : null}
        </section>
      ) : null}

      <section className="card stack" aria-labelledby="timer-h">
        <h3 id="timer-h" className="eyebrow">
          {t('upasona.timer')}
        </h3>
        <p className="timer" aria-live="off" role="timer">
          {formatClock(watch.elapsed)}
          {target ? <span className="muted small"> / {formatClock(target)}</span> : null}
        </p>
        {target ? (
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label={t('upasona.timer')}>
            <span style={{ width: `${progress * 100}%` }} />
          </div>
        ) : null}
        <div className="row">
          {watch.running ? (
            <button type="button" className="btn" onClick={watch.pause}>
              {t('pranayam.pause')}
            </button>
          ) : (
            <button type="button" className="btn" onClick={watch.start} disabled={completed}>
              {watch.elapsed > 0 ? t('pranayam.resume') : t('common.start')}
            </button>
          )}
          {watch.elapsed > 0 && !watch.running && !completed ? (
            <button type="button" className="btn btn-ghost" onClick={watch.reset}>
              {t('upasona.reset')}
            </button>
          ) : null}
        </div>
      </section>

      <Lyrics session={session} locale={locale} />

      <section className="stack" aria-live="polite">
        {completed ? (
          <div className="notice notice-success" role="status">
            <span>
              {t('upasona.completed')} <Link href="/upasona">{t('upasona.backToToday')}</Link>
            </span>
          </div>
        ) : signedIn ? (
          <button type="button" className="btn btn-primary btn-block" onClick={complete} disabled={log.isPending}>
            {t('upasona.complete')}
          </button>
        ) : (
          <Link href={`/login?next=/upasona/${slot}`} className="btn btn-block">
            {t('upasona.signInToLog')}
          </Link>
        )}
        {log.error ? <ErrorState error={log.error} /> : null}
      </section>

      {session.attribution || session.license ? (
        <p className="muted tiny">
          {session.attribution}
          {session.license ? ` · ${t('common.license')}: ${session.license}` : ''}
          {session.sourceUrl ? (
            <>
              {' · '}
              <a href={session.sourceUrl} target="_blank" rel="noreferrer">
                {session.sourceName ?? t('common.source')}
              </a>
            </>
          ) : null}
        </p>
      ) : null}
    </article>
  );
}

function Lyrics({ session, locale }: { session: UpasonaSession; locale: Locale }) {
  const t = useT();
  const sa = session.lyrics?.sa;
  const local = session.lyrics?.[locale] || (locale !== 'bn' ? session.lyrics?.en : null) || session.lyrics?.bn;
  const translit = session.transliteration ? pick(session.transliteration, locale) : '';
  const meaning = session.meaning ? pick(session.meaning, locale) : '';
  if (!sa && !local && !meaning) return null;
  return (
    <section className="card stack" aria-labelledby="lyrics-h">
      <h3 id="lyrics-h" className="eyebrow">
        {t('upasona.lyrics')}
      </h3>
      {sa ? (
        <p lang="sa" className="sanskrit" style={{ whiteSpace: 'pre-line' }}>
          {sa}
        </p>
      ) : null}
      {local && local !== sa ? (
        <p lang={locale} style={{ whiteSpace: 'pre-line', lineHeight: 1.8 }}>
          {local}
        </p>
      ) : null}
      {translit ? (
        <p className="muted" style={{ whiteSpace: 'pre-line', fontStyle: 'italic' }}>
          {translit}
        </p>
      ) : null}
      {meaning ? (
        <>
          <h3 className="eyebrow">{t('upasona.meaning')}</h3>
          <p>{meaning}</p>
        </>
      ) : null}
    </section>
  );
}
