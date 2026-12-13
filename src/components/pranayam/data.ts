'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';
import { api, newIdempotencyKey } from '@/lib/api';
import type { Acknowledgement, Level, PranayamSession, PranayamStats, TypesResponse } from '@/lib/pranayam';
import { useSession } from '../session';
import { useEnqueue } from '../sync-provider';

// Keys start with 'pranayam' so a sync pull of pranayam_sessions refreshes them.
export const PK = {
  types: ['pranayam', 'types'] as const,
  acks: ['pranayam', 'acks'] as const,
  stats: ['pranayam', 'stats'] as const,
  history: ['pranayam', 'history'] as const,
};

export function usePranayamTypes() {
  return useQuery({ queryKey: PK.types, queryFn: () => api<TypesResponse>('/pranayam/types'), staleTime: 30 * 60_000 });
}

export function usePranayamStats() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: PK.stats, queryFn: () => api<PranayamStats>('/pranayam/stats'), enabled: signedIn });
}

export function usePranayamHistory() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: PK.history, queryFn: () => api<{ from: string; to: string; sessions: PranayamSession[] }>('/pranayam/history'), enabled: signedIn });
}

// ---- Safety acknowledgements: on the account when signed in, on this device for guests ----

const LOCAL_KEY = 'upasona-pranayam-ack';
const EVENT = 'upasona-pranayam-ack';

function readLocal(): string {
  try {
    return localStorage.getItem(LOCAL_KEY) ?? '';
  } catch {
    return '';
  }
}
function subscribe(fn: () => void) {
  window.addEventListener(EVENT, fn);
  window.addEventListener('storage', fn);
  return () => {
    window.removeEventListener(EVENT, fn);
    window.removeEventListener('storage', fn);
  };
}

/** Subjects this user/device has accepted, and a function to accept more. */
export function useAcknowledgements() {
  const { signedIn } = useSession();
  const qc = useQueryClient();
  const server = useQuery({ queryKey: PK.acks, queryFn: () => api<Acknowledgement[]>('/pranayam/acknowledgements'), enabled: signedIn });
  const local = useSyncExternalStore(subscribe, readLocal, () => '');
  const have = new Set([...(local ? local.split(',') : []), ...(server.data ?? []).map((a) => a.subject)]);
  const accept = useCallback(
    async (subjects: string[]) => {
      try {
        localStorage.setItem(LOCAL_KEY, [...new Set([...readLocal().split(','), ...subjects])].filter(Boolean).join(','));
      } catch {
        // Storage blocked: the session below still carries acknowledged=true.
      }
      window.dispatchEvent(new Event(EVENT));
      if (signedIn) {
        for (const subject of subjects) await api('/pranayam/acknowledgements', { method: 'POST', body: { subject } }).catch(() => undefined);
        void qc.invalidateQueries({ queryKey: PK.acks });
      }
    },
    [signedIn, qc],
  );
  return { have, accept, loading: signedIn && server.isPending };
}

/** Device-local yyyy-mm-dd. */
export function localDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Save a finished session through the sync outbox (works offline). */
export function useLogPranayam() {
  const enqueue = useEnqueue();
  return useMutation({
    networkMode: 'always',
    mutationFn: async (input: { typeId: string; level: Level; rounds: number; durationSeconds: number; startedAt: Date }) => {
      const now = new Date();
      return enqueue('pranayam_sessions', {
        id: newIdempotencyKey(),
        typeId: input.typeId,
        level: input.level,
        rounds: input.rounds,
        durationSeconds: Math.max(1, Math.min(14_400, Math.round(input.durationSeconds))),
        startedAt: input.startedAt.toISOString(),
        date: localDate(input.startedAt),
        acknowledged: true,
        clientUpdatedAt: now.toISOString(),
      });
    },
  });
}

export function useDeletePranayam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/pranayam/sessions/${id}`, { method: 'DELETE' }),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['pranayam'] }),
  });
}
