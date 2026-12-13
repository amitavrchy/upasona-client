// Audio (F9): types and pure helpers (unit-tested).
import type { LocalizedText } from './i18n';

type L = Partial<LocalizedText> & { bn: string };
export type Track = {
  id: string;
  slug: string;
  albumId: string | null;
  title: L;
  artist: string | null;
  durationSeconds: number | null;
  fileSize: number | null;
  trackNumber: number | null;
  tags: string[];
  license?: string;
  attribution?: string | null;
};
export type TrackDetail = Track & {
  lyrics: L | null;
  transliteration: L | null;
  meaning: L | null;
  albumTitle: L | null;
  sourceName: string | null;
  sourceUrl: string | null;
  coverUrl: string | null;
  streamUrl: string | null;
  downloadUrl: string | null;
};
export type Album = {
  id: string;
  slug: string;
  title: L;
  description: L | null;
  artist: string | null;
  tradition: string;
  tags: string[];
  tracks: number;
  coverUrl: string | null;
  license?: string;
  attribution?: string | null;
};
export type AlbumDetail = Omit<Album, 'tracks'> & {
  tracks: Track[];
  sourceName: string | null;
  sourceUrl: string | null;
};
export type ManifestItem = Track & {
  downloadUrl: string | null;
  updatedAt: string;
};
export type PlaylistRecord = {
  id: string;
  name: string;
  trackIds: string[];
  clientUpdatedAt?: string;
};
export type FavoriteRecord = { id: string; clientUpdatedAt?: string };
/** What the player needs to play a track (subset of Track, plus an optional cover). */
export type QueueItem = Pick<Track, 'id' | 'slug' | 'title' | 'artist' | 'durationSeconds'> & { coverUrl?: string | null };

export const toQueueItem = (t: QueueItem): QueueItem => ({
  id: t.id,
  slug: t.slug,
  title: t.title,
  artist: t.artist,
  durationSeconds: t.durationSeconds,
  coverUrl: t.coverUrl ?? null,
});

/** m:ss or h:mm:ss. */
export function duration(seconds: number | null | undefined) {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return '–:––';
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export type Repeat = 'off' | 'all' | 'one';

/** Index after the current one, or null at the end (repeat all wraps, repeat one stays). */
export function nextIndex(i: number, length: number, repeat: Repeat, auto = false): number | null {
  if (!length) return null;
  if (repeat === 'one' && auto) return i;
  if (i + 1 < length) return i + 1;
  return repeat === 'off' ? null : 0;
}

/** Restart the current track when past 3 s, else go back one (wrapping with repeat all). */
export function prevIndex(i: number, length: number, position: number, repeat: Repeat): { index: number; restart: boolean } {
  if (position > 3 || !length) return { index: i, restart: true };
  if (i > 0) return { index: i - 1, restart: false };
  return repeat === 'all' ? { index: length - 1, restart: false } : { index: 0, restart: true };
}

/** Fisher-Yates shuffle that keeps `first` at the front. */
export function shuffled<T extends { id: string }>(items: readonly T[], firstId?: string, rand = Math.random): T[] {
  const rest = items.filter((x) => x.id !== firstId);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [rest[i], rest[j]] = [rest[j]!, rest[i]!];
  }
  const first = items.find((x) => x.id === firstId);
  return first ? [first, ...rest] : rest;
}

/** Move an item within a list (playlist reorder). */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return [...list];
  const out = [...list];
  const [x] = out.splice(from, 1);
  out.splice(to, 0, x!);
  return out;
}

/** Add a track to a playlist once. */
export const withTrack = (ids: readonly string[], id: string) => (ids.includes(id) ? [...ids] : [...ids, id]);

/** Order looked-up tracks like `ids`, dropping ones that no longer exist. */
export function inOrder<T extends { id: string }>(ids: readonly string[], rows: readonly T[] | undefined): T[] {
  const by = new Map((rows ?? []).map((r) => [r.id, r]));
  return ids.map((id) => by.get(id)).filter((r): r is T => !!r);
}

/** Seconds worth reporting as a play (skip accidental taps). */
export const MIN_PLAY_SECONDS = 5;
export const playSeconds = (listened: number) => (listened >= MIN_PLAY_SECONDS ? Math.min(36_000, Math.round(listened)) : null);

export const SLEEP_CHOICES = [0, 10, 15, 30, 45, 60] as const;
