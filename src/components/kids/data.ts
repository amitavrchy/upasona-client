'use client';

import { useQuery } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';
import { api } from '@/lib/api';
import { KIDS_MODE_KEY, type KidsProgress, type KidsSettings, type Story, type StorySummary } from '@/lib/kids';
import { useSession } from '../session';
import { useEnqueue, useLocalRecords } from '../sync-provider';

// Keys start with 'kids' so sync pulls of kids_progress refresh them.
export const useStories = (age: number | null) =>
  useQuery({ queryKey: ['kids', 'stories', age ?? ''], queryFn: () => api<StorySummary[]>('/kids/stories', { query: { age: age ?? undefined } }), staleTime: 30 * 60_000 });
export const useStory = (id: string) => useQuery({ queryKey: ['kids', 'story', id], queryFn: () => api<Story>(`/kids/stories/${id}`), staleTime: 30 * 60_000 });

export function useKidsSettings() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: ['kids', 'settings'], queryFn: () => api<KidsSettings>('/me/kids/settings'), enabled: signedIn, staleTime: 5 * 60_000 });
}

/** Reading progress per story (offline-safe via sync domain kids_progress, keyed by story id). */
export function useKidsProgress() {
  const { signedIn } = useSession();
  const local = useLocalRecords<KidsProgress>('kids_progress');
  const enqueue = useEnqueue();
  const list = signedIn ? (local.data ?? []) : [];
  return {
    get: (storyId: string) => list.find((p) => p.id === storyId) ?? null,
    save: (storyId: string, lastPage: number, completed?: boolean) =>
      signedIn ? enqueue('kids_progress', { id: storyId, lastPage, ...(completed ? { completed: true } : {}) }) : Promise.resolve(null),
  };
}

// ---------- kid mode (device-local) ----------

const EVENT = 'upasona-kids-mode';
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', cb);
  };
};
const read = () => {
  try {
    return localStorage.getItem(KIDS_MODE_KEY) === '1';
  } catch {
    return false;
  }
};

/** Kid mode keeps the child inside the kids corner until a grown-up passes the gate. */
export function useKidMode() {
  const on = useSyncExternalStore(subscribe, read, () => false);
  const set = useCallback((v: boolean) => {
    try {
      if (v) localStorage.setItem(KIDS_MODE_KEY, '1');
      else localStorage.removeItem(KIDS_MODE_KEY);
    } catch {
      /* private mode */
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [on, set] as const;
}
