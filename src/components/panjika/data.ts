'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { api } from '@/lib/api';
import { parsePlace, PLACE_KEY, placeKey, placeQuery, type FestivalListItem, type PanjikaDay, type PanjikaPlace, type PanjikaSettings, type Subscription } from '@/lib/panjika';
import type { Region } from '@/lib/profile';
import { useSession } from '../session';

const HOUR = 60 * 60_000;
const K = { settings: ['panjika', 'settings'], subs: ['panjika', 'subscriptions'] } as const;

const PLACE_EVENT = 'upasona-panjika-place';
const subscribePlace = (cb: () => void) => {
  window.addEventListener('storage', cb);
  window.addEventListener(PLACE_EVENT, cb);
  return () => {
    window.removeEventListener('storage', cb);
    window.removeEventListener(PLACE_EVENT, cb);
  };
};
const readPlace = () => {
  try {
    return localStorage.getItem(PLACE_KEY);
  } catch {
    return null;
  }
};

/** The chosen place, persisted on this device. */
export function usePlace() {
  const raw = useSyncExternalStore(subscribePlace, readPlace, () => null);
  const place = useMemo(() => parsePlace(raw), [raw]);
  const save = useCallback((p: PanjikaPlace) => {
    try {
      if (p.kind === 'auto') localStorage.removeItem(PLACE_KEY);
      else localStorage.setItem(PLACE_KEY, JSON.stringify(p));
    } catch {
      /* private mode */
    }
    window.dispatchEvent(new Event(PLACE_EVENT));
  }, []);
  return [place, save] as const;
}

export const useRegions = () => useQuery({ queryKey: ['public', 'regions'], queryFn: () => api<Region[]>('/regions'), staleTime: HOUR });

/** The region the server uses for a place (for its name and time zone); null for custom locations. */
export function useResolvedRegion(place: PanjikaPlace) {
  const regions = useRegions();
  const { user } = useSession();
  const list = regions.data ?? [];
  if (place.kind === 'location') return null;
  if (place.kind === 'region') return list.find((r) => r.code === place.code) ?? null;
  return list.find((r) => r.id === user?.regionId) ?? list.find((r) => r.isDefault) ?? null;
}

/** Panjika days in [from, to] (at most 62 days) for a place. */
export function usePanjikaRange(place: PanjikaPlace, from: string, to: string, enabled = true) {
  const { signedIn } = useSession();
  const { path, query } = placeQuery(place);
  return useQuery({
    // auto depends on the account region, so it differs between guest and signed-in.
    queryKey: ['panjika', 'range', placeKey(place), place.kind === 'auto' && signedIn ? 'me' : '', from, to],
    queryFn: () => api<PanjikaDay[]>(path, { query: { ...query, from, to } }),
    staleTime: 6 * HOUR,
    enabled,
  });
}

export function useFestivalList(place: PanjikaPlace) {
  const { signedIn } = useSession();
  const region = place.kind === 'region' ? place.code : undefined;
  return useQuery({
    queryKey: ['panjika', 'festivals', region ?? '', signedIn ? 'me' : ''],
    queryFn: () => api<FestivalListItem[]>('/panjika/festivals', { query: { region } }),
    staleTime: HOUR,
  });
}

export function useSubscriptions() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: K.subs, queryFn: () => api<Subscription[]>('/me/panjika/subscriptions'), enabled: signedIn });
}

export function useFollow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ festival, follow }: { festival: Pick<Subscription, 'id' | 'slug' | 'name'>; follow: boolean }) =>
      api(`/panjika/festivals/${festival.id}/subscription`, { method: follow ? 'PUT' : 'DELETE' }),
    onMutate: async ({ festival, follow }) => {
      await qc.cancelQueries({ queryKey: K.subs });
      const prev = qc.getQueryData<Subscription[]>(K.subs);
      qc.setQueryData<Subscription[]>(K.subs, (old = []) =>
        follow ? [...old.filter((s) => s.id !== festival.id), { ...festival, subscribedAt: new Date().toISOString() }] : old.filter((s) => s.id !== festival.id),
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(K.subs, ctx?.prev),
    onSettled: () => void qc.invalidateQueries({ queryKey: K.subs }),
  });
}

export function usePanjikaSettings() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: K.settings, queryFn: () => api<PanjikaSettings>('/me/panjika/settings'), enabled: signedIn });
}

export function useSavePanjikaSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (s: PanjikaSettings) => {
      const { festivals, ekadashi, purnima, amavasya, daysBefore, reminderTime } = s;
      return api<PanjikaSettings>('/me/panjika/settings', { method: 'PUT', body: { festivals, ekadashi, purnima, amavasya, daysBefore, reminderTime: reminderTime.slice(0, 5) } });
    },
    onSuccess: (row) => qc.setQueryData(K.settings, row),
  });
}
