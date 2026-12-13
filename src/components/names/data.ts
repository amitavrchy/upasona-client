'use client';

import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { filterQuery, mergeFavorites, type BabyName, type Letter, type NameFilters, type NamesMeta, type Script, type SharedList } from '@/lib/names';
import { useSession } from '../session';
import { useEnqueue, useLocalRecords } from '../sync-provider';

// Keys start with 'names' so sync pulls of name_favorites refresh them.
const LONG = 60 * 60_000;
export const useNamesMeta = () => useQuery({ queryKey: ['names', 'meta'], queryFn: () => api<NamesMeta>('/names/meta'), staleTime: LONG });
export const useLetters = (script: Script) => useQuery({ queryKey: ['names', 'letters', script], queryFn: () => api<Letter[]>('/names/letters', { query: { script } }), staleTime: LONG });
export const useName = (id: string) => useQuery({ queryKey: ['names', 'one', id], queryFn: () => api<BabyName>(`/names/${id}`), staleTime: LONG });
export const useSharedList = (token: string) => useQuery({ queryKey: ['names', 'shared', token], queryFn: () => api<SharedList>(`/names/shared/${encodeURIComponent(token)}`), staleTime: 10 * 60_000 });

export function useNames(f: NameFilters) {
  const query = filterQuery(f);
  return useInfiniteQuery({
    queryKey: ['names', 'list', query],
    queryFn: ({ pageParam }) => api<{ items: BabyName[]; nextCursor: string | null }>('/names', { query: { ...query, limit: 30, cursor: pageParam || undefined } }),
    initialPageParam: '',
    getNextPageParam: (p) => p.nextCursor ?? undefined,
    staleTime: 10 * 60_000,
  });
}

type FavRecord = { id: string; clientUpdatedAt?: string };

/** Favorite name ids on this device (sync domain name_favorites), newest first. */
export function useNameFavorites() {
  const { signedIn } = useSession();
  const local = useLocalRecords<FavRecord>('name_favorites');
  const enqueue = useEnqueue();
  const ids = signedIn ? [...(local.data ?? [])].sort((a, b) => (b.clientUpdatedAt ?? '').localeCompare(a.clientUpdatedAt ?? '')).map((r) => r.id) : [];
  return {
    ready: !signedIn || !local.isPending,
    ids,
    has: (id: string) => ids.includes(id),
    toggle: (id: string, on: boolean) => enqueue('name_favorites', on ? { id } : { id, deleted: true }),
  };
}

/** Favorite names with details: the server list, plus any added offline/not yet synced. */
export function useFavoriteNames(ids: string[]) {
  const { signedIn } = useSession();
  return useQuery({
    queryKey: ['names', 'favorites', [...ids].sort().join(',')],
    queryFn: async () => {
      const server = await api<BabyName[]>('/me/names/favorites');
      const { have, missing } = mergeFavorites(ids, server);
      const extra = await Promise.all(missing.map((id) => api<BabyName>(`/names/${id}`).catch(() => null)));
      const all = [...have, ...extra.filter((x): x is BabyName => !!x)];
      return ids.map((id) => all.find((n) => n.id === id)).filter((n): n is BabyName => !!n);
    },
    enabled: signedIn,
    placeholderData: (prev) => prev,
  });
}

export const useCreateShare = () => useMutation({ mutationFn: (b: { title?: string; nameIds: string[] }) => api<{ token: string; url: string }>('/me/names/shares', { method: 'POST', body: b }) });
