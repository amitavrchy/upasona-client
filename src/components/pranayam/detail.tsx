'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { INTL_TAG, pick, type Locale } from '@/lib/i18n';
import { buildSteps, LEVELS, requiredAcks, roundsDone, scaleFor, stepAt, totalSeconds, type Level, type PranayamType, type Step } from '@/lib/pranayam';
import { formatClock } from '@/lib/upasona';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Empty, ErrorState, Loading, PageHeader, useHydrated } from '../ui';
import { useAcknowledgements, useLogPranayam, usePranayamTypes } from './data';
import { TechniqueChip } from './hub';

export function PranayamDetail({ slug }: { slug: string }) {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const q = usePranayamTypes();
  const type = q.data?.types.find((x) => x.slug === slug);
  return (
    <div className="page">
      <PageHeader title={type ? pick(type.name, locale) : t('pranayam.title')} back="/pranayam" />
      {!hydrated || q.isPending ? (
        <Loading lines={4} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !type ? (
        <Empty>{t('common.notFound')}</Empty>
      ) : (
        <Practice key={type.id} type={type} disclaimer={pick(q.data.disclaimer, locale)} />
      )}
    </div>
  );
}

function Practice({ type, disclaimer }: { type: PranayamType; disclaimer: string }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const acks = useAcknowledgements();
  const levels = LEVELS.filter((l) => type.levels.some((x) => x.level === l));
  const [level, setLevel] = useState<Level>(levels[0] ?? 'beginner');
  const cfg = type.levels.find((l) => l.level === level)!;
  const [rounds, setRounds] = useState(cfg.rounds);
  const [voice, setVoice] = useState(true);
  const [haptics, setHaptics] = useState(true);
  const [ticked, setTicked] = useState(false);
  const [running, setRunning] = useState(false);
  const needed = requiredAcks(type);
  const accepted = needed.every((s) => acks.have.has(s));
  const steps = useMemo(() => buildSteps(type.technique, cfg, rounds), [type.technique, cfg, rounds]);

  if (running) return <BreathSession type={type} level={level} steps={steps} voice={voice} haptics={haptics} locale={locale} onExit={() => setRunning(false)} />;

  const start = async () => {
    if (!accepted) await acks.accept(needed);
    setRunning(true);
  };

  return (
    <div className="stack-lg">
      {type.summary ? <p>{pick(type.summary, locale)}</p> : null}
      <Info title={t('pranayam.instructions')} text={pick(type.instructions, locale)} />
      <Info title={t('pranayam.benefits')} text={pick(type.benefits, locale)} />

      <section className="card stack" aria-labelledby="setup-h">
        <h2 id="setup-h" style={{ fontSize: '1.05rem' }}>
          {t('pranayam.setup')}
        </h2>
        <div className="field">
          <span>{t('pranayam.level')}</span>
          <fieldset className="segmented" aria-label={t('pranayam.level')}>
            {levels.map((l) => (
              <label key={l} className="segmented-item">
                <input
                  type="radio"
                  name="level"
                  checked={level === l}
                  onChange={() => {
                    setLevel(l);
                    setRounds(type.levels.find((x) => x.level === l)!.rounds);
                  }}
                />
                <span>{t(`pranayam.level.${l}`)}</span>
              </label>
            ))}
          </fieldset>
        </div>
        <div className="row">
          <TechniqueChip type={{ ...type, levels: [cfg] }} />
          <span className="chip">{t('common.minutes', { n: f.number(Math.max(1, Math.round(totalSeconds(steps) / 60))) })}</span>
        </div>
        {type.technique === 'ratio' ? <p className="muted small">{t('pranayam.ratio')}</p> : null}
        <label className="field" style={{ maxWidth: 200 }}>
          <span>{t('pranayam.rounds')}</span>
          <input className="input" type="number" min={1} max={Math.max(cfg.rounds * 3, 10)} value={rounds} onChange={(e) => setRounds(Math.max(1, Math.min(cfg.rounds * 3 || 30, Number(e.target.value) || 1)))} />
        </label>
        <label className="check">
          <input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} />
          <span>{t('pranayam.voice')}</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={haptics} onChange={(e) => setHaptics(e.target.checked)} />
          <span>{t('pranayam.haptics')}</span>
        </label>
      </section>

      <section className={`card stack${type.warningLevel === 'strong' ? ' card-warn' : ''}`} aria-labelledby="safety-h">
        <h2 id="safety-h" style={{ fontSize: '1.05rem' }}>
          {t('pranayam.disclaimer')}
        </h2>
        {type.warningLevel === 'strong' ? (
          <p className="notice notice-warn" role="note">
            {t('pranayam.strongWarning')}
          </p>
        ) : null}
        <p className="small">{disclaimer}</p>
        {type.contraindications ? (
          <>
            <h3 className="eyebrow">{t('pranayam.contraindications')}</h3>
            <p className="small">{pick(type.contraindications, locale)}</p>
          </>
        ) : null}
        {type.safetyNotes ? (
          <>
            <h3 className="eyebrow">{t('pranayam.safety')}</h3>
            <p className="small">{pick(type.safetyNotes, locale)}</p>
          </>
        ) : null}
        {accepted ? (
          <p className="muted small">{t('pranayam.acknowledged')}</p>
        ) : (
          <label className="check">
            <input type="checkbox" checked={ticked} onChange={(e) => setTicked(e.target.checked)} />
            <span>{t('pranayam.acknowledge')}</span>
          </label>
        )}
      </section>

      <button type="button" className="btn btn-primary btn-block" disabled={acks.loading || (!accepted && !ticked)} onClick={() => void start()}>
        {t('pranayam.start')}
      </button>
      {type.attribution ? (
        <p className="muted tiny">
          {type.attribution}
          {type.license ? ` · ${t('common.license')}: ${type.license}` : ''}
        </p>
      ) : null}
    </div>
  );
}

function Info({ title, text }: { title: string; text: string }) {
  if (!text) return null;
  return (
    <section className="stack" style={{ gap: 6 }}>
      <h2 className="eyebrow">{title}</h2>
      <p>{text}</p>
    </section>
  );
}

const PHASE_KEY = {
  inhale: 'pranayam.phase.inhale',
  holdIn: 'pranayam.phase.holdIn',
  exhale: 'pranayam.phase.exhale',
  holdOut: 'pranayam.phase.holdOut',
  rest: 'pranayam.phase.rest',
  stroke: 'pranayam.phase.stroke',
} as const;

function speak(text: string, locale: Locale) {
  if (!text || typeof speechSynthesis === 'undefined') return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = INTL_TAG[locale];
    u.rate = 0.9;
    speechSynthesis.speak(u);
  } catch {
    // Speech not available: the screen still shows the phase.
  }
}

/** The guided timer: animated circle, phase, countdown and round counter. */
function BreathSession({ type, level, steps, voice, haptics, locale, onExit }: { type: PranayamType; level: Level; steps: Step[]; voice: boolean; haptics: boolean; locale: Locale; onExit: () => void }) {
  const t = useT();
  const f = useFormat();
  const { signedIn } = useSession();
  const log = useLogPranayam();
  const [startedAt] = useState(() => new Date());
  const [anchor, setAnchor] = useState<number | null>(() => Date.now());
  const [banked, setBanked] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [saved, setSaved] = useState(false);
  const total = totalSeconds(steps);
  const elapsed = Math.min(total, banked + (anchor === null ? 0 : (now - anchor) / 1000));
  const pos = stepAt(steps, elapsed);
  const step = pos.done ? null : pos.step;
  const lastIndex = useRef(-1);

  useEffect(() => {
    if (anchor === null || pos.done) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [anchor, pos.done]);

  // Cue each new step (voice + vibration) and the end.
  useEffect(() => {
    if (pos.index === lastIndex.current) return;
    lastIndex.current = pos.index;
    const cueKey = pos.done ? 'finish' : step?.phase;
    if (voice && cueKey) speak(pick(type.voiceCues?.[cueKey as keyof NonNullable<PranayamType['voiceCues']>], locale) || (step ? t(PHASE_KEY[step.phase]) : ''), locale);
    if (haptics && 'vibrate' in navigator) navigator.vibrate(pos.done ? [120, 80, 120] : 60);
  }, [pos.index, pos.done, step, voice, haptics, locale, type.voiceCues, t]);

  // Keep the screen awake while breathing.
  useEffect(() => {
    if (pos.done || !('wakeLock' in navigator)) return;
    let lock: { release: () => Promise<void> } | null = null;
    (navigator as Navigator & { wakeLock: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock
      .request('screen')
      .then((l) => (lock = l))
      .catch(() => undefined);
    return () => void lock?.release().catch(() => undefined);
  }, [pos.done]);

  useEffect(
    () => () => {
      if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    },
    [],
  );

  const pause = () => {
    if (anchor === null) return;
    setBanked(elapsed);
    setAnchor(null);
  };
  const resume = () => {
    setNow(Date.now());
    setAnchor(Date.now());
  };
  const save = () => {
    pause();
    if (!signedIn || saved || elapsed < 1) return;
    log.mutate({ typeId: type.id, level, rounds: roundsDone(steps, elapsed), durationSeconds: elapsed, startedAt }, { onSuccess: () => setSaved(true) });
  };

  // Save automatically when the last step ends.
  useEffect(() => {
    if (pos.done && signedIn && !saved && !log.isPending && !log.isError) {
      log.mutate({ typeId: type.id, level, rounds: roundsDone(steps, total), durationSeconds: total, startedAt }, { onSuccess: () => setSaved(true) });
    }
  }, [pos.done, signedIn, saved, log, type.id, level, steps, total, startedAt]);

  const scale = scaleFor(step?.phase);
  const strokeCount = step?.phase === 'stroke' ? Math.min(step.strokes ?? 0, Math.floor(pos.intoStep) + 1) : null;
  const totalRounds = steps.reduce((m, s) => Math.max(m, s.round), 0);

  return (
    <section className="stack-lg" aria-labelledby="breath-h" style={{ alignItems: 'center', textAlign: 'center' }}>
      <h2 id="breath-h" className="sr-only">
        {pick(type.name, locale)}
      </h2>
      <p className="muted small">{step ? t('pranayam.round', { n: f.number(step.round), total: f.number(totalRounds) }) : t('pranayam.done')}</p>
      <div className="breath" aria-hidden="true">
        <div
          className={`breath-circle${step?.phase === 'stroke' ? ' breath-pulse' : ''}`}
          style={{ transform: `scale(${pos.done ? 0.7 : scale})`, transitionDuration: step && (step.phase === 'inhale' || step.phase === 'exhale') ? `${step.seconds}s` : '0.6s' }}
        />
        <div className="breath-label">
          <strong>{step ? t(PHASE_KEY[step.phase]) : '✓'}</strong>
          {step ? <span className="timer" style={{ fontSize: '2.2rem' }}>{strokeCount !== null ? f.number(strokeCount) : f.number(pos.remaining)}</span> : null}
        </div>
      </div>
      <p className="sr-only" aria-live="assertive">
        {step ? t(PHASE_KEY[step.phase]) : t('pranayam.done')}
      </p>
      <div className="progress" style={{ width: '100%' }} role="progressbar" aria-valuemin={0} aria-valuemax={Math.round(total)} aria-valuenow={Math.round(elapsed)} aria-label={t('upasona.timer')}>
        <span style={{ width: `${(elapsed / total) * 100}%` }} />
      </div>
      <p className="muted small">
        {formatClock(elapsed)} / {formatClock(total)}
      </p>

      {saved ? (
        <div className="notice notice-success" role="status">
          <span>
            {t('pranayam.logged')} <Link href="/pranayam">{t('pranayam.backToList')}</Link>
          </span>
        </div>
      ) : null}
      {log.error ? <ErrorState error={log.error} /> : null}
      {!signedIn && (pos.done || anchor === null) ? (
        <Link href={`/login?next=/pranayam/${type.slug}`} className="btn">
          {t('upasona.signInToLog')}
        </Link>
      ) : null}

      <div className="row" style={{ justifyContent: 'center' }}>
        {!pos.done && !saved ? (
          anchor === null ? (
            <button type="button" className="btn btn-primary" onClick={resume}>
              {t('pranayam.resume')}
            </button>
          ) : (
            <button type="button" className="btn" onClick={pause}>
              {t('pranayam.pause')}
            </button>
          )
        ) : null}
        {!pos.done && !saved && signedIn ? (
          <button type="button" className="btn" onClick={save} disabled={log.isPending || elapsed < 1}>
            {t('pranayam.finish')}
          </button>
        ) : null}
        <button type="button" className="btn btn-ghost" onClick={onExit}>
          {saved || pos.done ? t('common.done') : t('common.cancel')}
        </button>
      </div>
    </section>
  );
}
