'use client';

import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { nextIndex, playSeconds, prevIndex, shuffled, toQueueItem, type QueueItem, type Repeat, type TrackDetail } from '@/lib/audio';
import { pick } from '@/lib/i18n';
import { PRODUCT } from '@/lib/brand';
import { useLocale } from '../locale-provider';
import { offlineUrl } from './offline';

type Player = {
  queue: QueueItem[];
  index: number;
  current: QueueItem | null;
  playing: boolean;
  loading: boolean;
  error: boolean;
  repeat: Repeat;
  shuffle: boolean;
  sleepAt: number | null;
  playQueue: (items: QueueItem[], startId?: string) => void;
  addToQueue: (item: QueueItem) => void;
  playAt: (i: number) => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (s: number) => void;
  setRepeat: (r: Repeat) => void;
  toggleShuffle: () => void;
  setSleep: (minutes: number) => void;
  close: () => void;
};
type Position = { position: number; duration: number };

const PlayerContext = createContext<Player | null>(null);
const PositionContext = createContext<Position>({ position: 0, duration: 0 });
const STORE_KEY = 'upasona-player';

export const trackQueryKey = (id: string) => ['audio', 'track', id] as const;

export function usePlayer() {
  const p = useContext(PlayerContext);
  if (!p) throw new Error('usePlayer outside AudioPlayerProvider');
  return p;
}
export const usePosition = () => useContext(PositionContext);

/** One audio element for the whole app, so playback continues across pages. */
export function AudioPlayerProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const locale = useLocale();
  const audio = useRef<HTMLAudioElement | null>(null);
  const blobUrl = useRef<string | null>(null);
  const listened = useRef({ id: '', seconds: 0, last: 0 });
  const original = useRef<QueueItem[] | null>(null);
  const loadSeq = useRef(0);
  const restored = useRef(false);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [repeat, setRepeat] = useState<Repeat>('off');
  const [shuffle, setShuffle] = useState(false);
  const [sleepAt, setSleepAt] = useState<number | null>(null);
  const [pos, setPos] = useState<Position>({ position: 0, duration: 0 });
  const state = useRef({ queue, index, repeat });
  useEffect(() => {
    state.current = { queue, index, repeat };
  }, [queue, index, repeat]);
  const current = queue[index] ?? null;

  const reportPlay = useCallback(() => {
    const l = listened.current;
    const seconds = playSeconds(l.seconds);
    if (l.id && seconds != null)
      void api('/audio/plays', {
        method: 'POST',
        body: { trackId: l.id, seconds },
      }).catch(() => undefined);
    listened.current = { id: '', seconds: 0, last: 0 };
  }, []);

  const load = useCallback(
    async (item: QueueItem, autoplay: boolean, startAt = 0) => {
      const el = audio.current;
      if (!el) return;
      const seq = ++loadSeq.current;
      reportPlay();
      listened.current = { id: item.id, seconds: 0, last: startAt };
      setError(false);
      setLoading(true);
      try {
        let src = await offlineUrl(item.id);
        if (!src) {
          const detail = await qc.fetchQuery({
            queryKey: trackQueryKey(item.id),
            queryFn: () => api<TrackDetail>(`/audio/tracks/${item.id}`),
            staleTime: 20 * 60_000,
          });
          src = detail.streamUrl;
        }
        if (seq !== loadSeq.current) return;
        if (!src) throw new Error('no source');
        if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
        blobUrl.current = src.startsWith('blob:') ? src : null;
        el.src = src;
        if (startAt) el.currentTime = startAt;
        if (autoplay) await el.play();
      } catch (e) {
        if (seq !== loadSeq.current) return;
        // Autoplay blocked is not an error: the user can press play.
        if (!(e instanceof DOMException && e.name === 'NotAllowedError')) setError(true);
      } finally {
        if (seq === loadSeq.current) setLoading(false);
      }
    },
    [qc, reportPlay],
  );

  const playAt = useCallback(
    (i: number) => {
      const item = state.current.queue[i];
      if (!item) return;
      setIndex(i);
      void load(item, true);
    },
    [load],
  );

  const next = useCallback(
    (auto = false) => {
      const { queue: q, index: i, repeat: r } = state.current;
      const n = nextIndex(i, q.length, r, auto);
      if (n == null) {
        audio.current?.pause();
        reportPlay();
        return;
      }
      if (n === i && audio.current) {
        audio.current.currentTime = 0;
        void audio.current.play().catch(() => undefined);
        return;
      }
      playAt(n);
    },
    [playAt, reportPlay],
  );

  const prev = useCallback(() => {
    const el = audio.current;
    const { queue: q, index: i, repeat: r } = state.current;
    const p = prevIndex(i, q.length, el?.currentTime ?? 0, r);
    if (p.restart && el) el.currentTime = 0;
    else playAt(p.index);
  }, [playAt]);

  // Create the element once; wire its events.
  useEffect(() => {
    const el = new Audio();
    el.preload = 'metadata';
    audio.current = el;
    const onTime = () => {
      const l = listened.current;
      const d = el.currentTime - l.last;
      if (d > 0 && d < 2) l.seconds += d;
      l.last = el.currentTime;
      setPos({
        position: el.currentTime,
        duration: Number.isFinite(el.duration) ? el.duration : 0,
      });
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnded = () => next(true);
    const onError = () => el.src && setError(true);
    el.addEventListener('timeupdate', onTime);
    el.addEventListener('loadedmetadata', onTime);
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);
    el.addEventListener('error', onError);
    // Restore the last queue (paused) after a reload.
    const restore = window.setTimeout(() => {
      restored.current = true;
      try {
        const saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null') as { queue: QueueItem[]; index: number; position: number } | null;
        if (saved?.queue?.length) {
          const i = Math.min(Math.max(0, saved.index), saved.queue.length - 1);
          state.current = { ...state.current, queue: saved.queue, index: i };
          setQueue(saved.queue);
          setIndex(i);
          void load(saved.queue[i]!, false, saved.position || 0);
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => {
      window.clearTimeout(restore);
      el.pause();
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('loadedmetadata', onTime);
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('error', onError);
      audio.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount once
  }, []);

  // Remember the queue and position (throttled by timeupdate's ~4 Hz plus the 5 s bucket).
  const bucket = Math.floor(pos.position / 5);
  useEffect(() => {
    // Not before the saved queue was read, or the empty initial queue would erase it.
    if (!restored.current) return;
    try {
      if (!queue.length) localStorage.removeItem(STORE_KEY);
      else
        localStorage.setItem(
          STORE_KEY,
          JSON.stringify({
            queue: queue.slice(0, 200),
            index,
            position: audio.current?.currentTime ?? 0,
          }),
        );
    } catch {
      /* ignore */
    }
  }, [queue, index, bucket]);

  // Report the play when the tab is closed.
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && reportPlay();
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [reportPlay]);

  // Sleep timer.
  useEffect(() => {
    if (!sleepAt) return;
    const id = window.setTimeout(
      () => {
        audio.current?.pause();
        setSleepAt(null);
      },
      Math.max(0, sleepAt - Date.now()),
    );
    return () => window.clearTimeout(id);
  }, [sleepAt]);

  // Lock screen / media keys.
  useEffect(() => {
    if (!('mediaSession' in navigator) || !current) return;
    const ms = navigator.mediaSession;
    ms.metadata = new MediaMetadata({
      title: pick(current.title, locale),
      artist: current.artist ?? PRODUCT,
      album: PRODUCT,
      artwork: [{ src: current.coverUrl || '/icons/icon-192.png', sizes: '192x192' }],
    });
    const set = (a: MediaSessionAction, h: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(a, h);
      } catch {
        /* unsupported action */
      }
    };
    set('play', () => void audio.current?.play());
    set('pause', () => audio.current?.pause());
    set('nexttrack', () => next());
    set('previoustrack', () => prev());
    set('seekto', (d) => {
      if (audio.current && d.seekTime != null) audio.current.currentTime = d.seekTime;
    });
  }, [current, locale, next, prev]);

  const value = useMemo<Player>(
    () => ({
      queue,
      index,
      current,
      playing,
      loading,
      error,
      repeat,
      shuffle,
      sleepAt,
      playQueue: (items, startId) => {
        const list = items.map(toQueueItem);
        if (!list.length) return;
        original.current = list;
        const q = shuffle ? shuffled(list, startId ?? list[0]!.id) : list;
        const i = Math.max(
          0,
          q.findIndex((x) => x.id === (startId ?? q[0]!.id)),
        );
        setQueue(q);
        setIndex(i);
        state.current = { ...state.current, queue: q, index: i };
        void load(q[i]!, true);
      },
      addToQueue: (item) => {
        if (!state.current.queue.length) return value.playQueue([item]);
        setQueue((q) => (q.some((x) => x.id === item.id) ? q : [...q, toQueueItem(item)]));
      },
      playAt,
      toggle: () => {
        const el = audio.current;
        if (!el || !current) return;
        if (error) return void load(current, true, el.currentTime);
        if (el.paused) void el.play().catch(() => setError(true));
        else el.pause();
      },
      next: () => next(),
      prev,
      seek: (s) => {
        if (audio.current) audio.current.currentTime = s;
      },
      setRepeat,
      toggleShuffle: () => {
        if (!current) return setShuffle((s) => !s);
        if (shuffle) {
          const base = original.current ?? queue;
          setQueue(base);
          setIndex(
            Math.max(
              0,
              base.findIndex((x) => x.id === current.id),
            ),
          );
        } else {
          original.current = queue;
          setQueue(shuffled(queue, current.id));
          setIndex(0);
        }
        setShuffle(!shuffle);
      },
      setSleep: (m) => setSleepAt(m ? Date.now() + m * 60_000 : null),
      close: () => {
        reportPlay();
        loadSeq.current++;
        const el = audio.current;
        if (el) {
          el.pause();
          el.removeAttribute('src');
          el.load();
        }
        setQueue([]);
        setIndex(0);
        setSleepAt(null);
        setError(false);
        setPos({ position: 0, duration: 0 });
      },
    }),
    [queue, index, current, playing, loading, error, repeat, shuffle, sleepAt, load, playAt, next, prev, reportPlay],
  );

  return (
    <PlayerContext.Provider value={value}>
      <PositionContext.Provider value={pos}>{children}</PositionContext.Provider>
    </PlayerContext.Provider>
  );
}
