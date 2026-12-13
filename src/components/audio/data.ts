'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { api, newIdempotencyKey } from '@/lib/api';
import { inOrder, withTrack, type Album, type AlbumDetail, type FavoriteRecord, type ManifestItem, type PlaylistRecord, type Track, type TrackDetail } from '@/lib/audio';
import { useSession } from '../session';
import { useEnqueue, useLocalRecords } from '../sync-provider';
import { trackQueryKey } from './player';

// Keys start with 'audio' so sync pulls of audio_* refresh them.
const LONG = 30 * 60_000;
export const useAlbums = () =>
  useQuery({
    queryKey: ['audio', 'albums'],
    queryFn: () => api<Album[]>('/audio/albums'),
    staleTime: LONG,
  });
export const useAlbum = (id: string) =>
  useQuery({
    queryKey: ['audio', 'album', id],
    queryFn: () => api<AlbumDetail>(`/audio/albums/${id}`),
    staleTime: LONG,
  });
export const usePopular = () =>
  useQuery({
    queryKey: ['audio', 'popular'],
    queryFn: () => api<Track[]>('/audio/popular'),
    staleTime: 10 * 60_000,
  });
/** Signed stream URLs expire after an hour: refresh well before. */
export const useTrack = (id: string) =>
  useQuery({
    queryKey: trackQueryKey(id),
    queryFn: () => api<TrackDetail>(`/audio/tracks/${id}`),
    staleTime: 20 * 60_000,
  });

export function useTracks(q: string) {
  return useInfiniteQuery({
    queryKey: ['audio', 'tracks', q],
    queryFn: ({ pageParam }) =>
      api<{ items: Track[]; nextCursor: string | null }>('/audio/tracks', {
        query: { q: q || undefined, limit: 30, cursor: pageParam || undefined },
      }),
    initialPageParam: '',
    getNextPageParam: (p) => p.nextCursor ?? undefined,
    staleTime: 5 * 60_000,
  });
}

export function useRecentTracks() {
  const { signedIn } = useSession();
  return useQuery({
    queryKey: ['audio', 'recent'],
    queryFn: () => api<Track[]>('/me/audio/recent'),
    enabled: signedIn,
  });
}

/** Track summaries for a list of ids (the public offline manifest doubles as a bulk lookup). */
export function useTracksByIds(ids: string[]) {
  const sorted = [...new Set(ids)].sort();
  const q = useQuery({
    queryKey: ['audio', 'by-ids', sorted.join(',')],
    queryFn: () =>
      api<ManifestItem[]>('/audio/offline-manifest', {
        method: 'POST',
        body: { trackIds: sorted },
      }),
    enabled: sorted.length > 0,
    staleTime: 20 * 60_000,
  });
  return {
    ...q,
    tracks: inOrder(ids, q.data),
    isPending: sorted.length > 0 && q.isPending,
  };
}

// ---------- favorites (sync domain audio_favorites, keyed by track id) ----------

export function useFavorites() {
  const { signedIn } = useSession();
  const local = useLocalRecords<FavoriteRecord>('audio_favorites');
  const enqueue = useEnqueue();
  const list = signedIn ? (local.data ?? []) : [];
  // Newest first.
  const ids = [...list].sort((a, b) => (b.clientUpdatedAt ?? '').localeCompare(a.clientUpdatedAt ?? '')).map((r) => r.id);
  return {
    ready: !signedIn || !local.isPending,
    ids,
    has: (id: string) => ids.includes(id),
    toggle: (id: string, on: boolean) => enqueue('audio_favorites', on ? { id } : { id, deleted: true }),
  };
}

// ---------- playlists (sync domain audio_playlists) ----------

export function usePlaylists() {
  const { signedIn } = useSession();
  const local = useLocalRecords<PlaylistRecord>('audio_playlists');
  const enqueue = useEnqueue();
  const list = signedIn ? [...(local.data ?? [])].sort((a, b) => (b.clientUpdatedAt ?? '').localeCompare(a.clientUpdatedAt ?? '')) : [];
  const save = (p: PlaylistRecord) =>
    enqueue('audio_playlists', {
      id: p.id,
      name: p.name,
      trackIds: p.trackIds,
    });
  return {
    ready: !signedIn || !local.isPending,
    list,
    get: (id: string) => list.find((p) => p.id === id) ?? null,
    create: (name: string, trackIds: string[] = []) => save({ id: newIdempotencyKey(), name, trackIds }),
    save,
    add: (p: PlaylistRecord, trackId: string) => save({ ...p, trackIds: withTrack(p.trackIds, trackId) }),
    remove: (id: string) => enqueue('audio_playlists', { id, deleted: true }),
  };
}
