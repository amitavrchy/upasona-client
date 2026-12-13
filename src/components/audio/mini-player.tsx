'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { duration, SLEEP_CHOICES, type Repeat } from '@/lib/audio';
import { pick } from '@/lib/i18n';
import { Icon } from '../icons';
import { useLocale, useT } from '../locale-provider';
import { usePlayer, usePosition } from './player';

const REPEATS: Repeat[] = ['off', 'all', 'one'];

function PlayIcon({ playing }: { playing: boolean }) {
  return (
    <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">
      {playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5v14l11-7z" />}
    </svg>
  );
}

function SkipIcon({ dir }: { dir: 'next' | 'prev' }) {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor" style={dir === 'prev' ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M6 5v14l9-7zM16 5h2.5v14H16z" />
    </svg>
  );
}

/** Player bar above the bottom navigation; shown while a queue exists. */
export function MiniPlayer() {
  const t = useT();
  const locale = useLocale();
  const p = usePlayer();
  const { position, duration: total } = usePosition();
  const [open, setOpen] = useState(false);
  if (!p.current) return null;
  const title = pick(p.current.title, locale);
  const max = total || p.current.durationSeconds || 0;
  return (
    <>
      <div className="player-spacer" aria-hidden="true" />
      <section className="player-bar" aria-label={t('audio.nowPlaying')}>
        {open ? <PlayerPanel /> : null}
        <input
          type="range"
          className="player-seek"
          min={0}
          max={max || 1}
          step={1}
          value={Math.min(position, max || 1)}
          onChange={(e) => p.seek(Number(e.target.value))}
          aria-label={t('audio.seek')}
          aria-valuetext={`${duration(position)} / ${duration(max)}`}
          disabled={!max}
        />
        <div className="player-row">
          <span className="player-cover" aria-hidden="true">
            {p.current.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.current.coverUrl} alt="" />
            ) : (
              <Icon name="audio" size={20} />
            )}
          </span>
          <Link href={`/audio/tracks/${p.current.id}`} className="player-title">
            <strong>{title}</strong>
            <span className="muted tiny">
              {p.error ? t('audio.playError') : p.loading ? t('common.loading') : `${duration(position)} / ${duration(max)}`}
              {p.current.artist ? ` · ${p.current.artist}` : ''}
            </span>
          </Link>
          <button type="button" className="icon-btn hide-narrow" onClick={p.prev} aria-label={t('audio.prev')}>
            <SkipIcon dir="prev" />
          </button>
          <button type="button" className="icon-btn player-play" onClick={p.toggle} aria-label={p.playing ? t('audio.pause') : t('audio.play')} aria-pressed={p.playing}>
            <PlayIcon playing={p.playing} />
          </button>
          <button type="button" className="icon-btn" onClick={p.next} aria-label={t('audio.next')} disabled={p.queue.length < 2 && p.repeat === 'off'}>
            <SkipIcon dir="next" />
          </button>
          <button type="button" className="icon-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={t('audio.queue')}>
            <Icon name="chevron" style={{ transform: open ? 'rotate(90deg)' : 'rotate(-90deg)' }} />
          </button>
        </div>
      </section>
    </>
  );
}

function PlayerPanel() {
  const t = useT();
  const locale = useLocale();
  const p = usePlayer();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!p.sleepAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, [p.sleepAt]);
  const sleepLeft = p.sleepAt ? Math.max(1, Math.round((p.sleepAt - now) / 60_000)) : 0;
  return (
    <div className="player-panel stack">
      <div className="row">
        <button type="button" className={`btn btn-sm${p.shuffle ? ' btn-primary' : ''}`} aria-pressed={p.shuffle} onClick={p.toggleShuffle}>
          {t('audio.shuffle')}
        </button>
        <label className="row small" style={{ gap: 6 }}>
          <span>{t('audio.repeat')}</span>
          <select className="select" value={p.repeat} onChange={(e) => p.setRepeat(e.target.value as Repeat)} style={{ width: 'auto' }}>
            {REPEATS.map((r) => (
              <option key={r} value={r}>
                {t(`audio.repeat.${r}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="row small" style={{ gap: 6 }}>
          <span>{t('audio.sleep')}</span>
          <select className="select" value={sleepLeft ? 'on' : '0'} onChange={(e) => e.target.value !== 'on' && p.setSleep(Number(e.target.value))} style={{ width: 'auto' }}>
            {sleepLeft ? <option value="on">{t('audio.sleepIn', { n: sleepLeft })}</option> : null}
            <option value="0">{t('audio.sleepOff')}</option>
            {SLEEP_CHOICES.filter(Boolean).map((m) => (
              <option key={m} value={String(m)}>
                {t('common.minutes', { n: m })}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn btn-sm btn-ghost" onClick={p.close} style={{ marginLeft: 'auto' }}>
          {t('audio.stop')}
        </button>
      </div>
      <h2 className="eyebrow">{t('audio.queue')}</h2>
      <ol className="player-queue">
        {p.queue.map((q, i) => (
          <li key={q.id}>
            <button type="button" className={`player-queue-item${i === p.index ? ' is-current' : ''}`} onClick={() => p.playAt(i)} aria-current={i === p.index ? 'true' : undefined}>
              <span>{pick(q.title, locale)}</span>
              <span className="muted tiny">{duration(q.durationSeconds)}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
