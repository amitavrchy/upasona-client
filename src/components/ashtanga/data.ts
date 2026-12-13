'use client';

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, newIdempotencyKey, nextCursor, type Page } from '@/lib/api';
import type { Counters, Day, DayPatch, JournalEntry, Limb, LimbsResponse, Prompt, Radar, TimerLimb } from '@/lib/ashtanga';
import { useSession } from '../session';

// Keys start with 'ashtanga' so sync pulls of ashtanga_days / ashtanga_journal refresh them.
export const AK = {
  limbs: ['ashtanga', 'limbs'] as const,
  day: (date: string) => ['ashtanga', 'day', date] as const,
  counters: ['ashtanga', 'counters'] as const,
  radar: (period: string) => ['ashtanga', 'radar', period] as const,
  prompt: ['ashtanga', 'prompt'] as const,
  journal: (limb?: string) => ['ashtanga', 'journal', limb ?? 'all'] as const,
};

export function useLimbs() {
  return useQuery({ queryKey: AK.limbs, queryFn: () => api<LimbsResponse>('/ashtanga/limbs'), staleTime: 60 * 60_000 });
}

export function useCounters() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: AK.counters, queryFn: () => api<Counters>('/ashtanga/counters'), enabled: signedIn });
}

export function useDay(date: string | undefined) {
  const { signedIn } = useSession();
  return useQuery({ queryKey: AK.day(date ?? ''), queryFn: () => api<Day>(`/ashtanga/days/${date}`), enabled: signedIn && !!date });
}

export function useRadar(period: 'week' | 'month') {
  const { signedIn } = useSession();
  return useQuery({ queryKey: AK.radar(period), queryFn: () => api<Radar>('/ashtanga/radar', { query: { period } }), enabled: signedIn, placeholderData: (p) => p });
}

export function usePrompt() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: AK.prompt, queryFn: () => api<Prompt | null>('/ashtanga/prompts/today'), enabled: signedIn, staleTime: 60 * 60_000 });
}

const refreshScores = (qc: ReturnType<typeof useQueryClient>) => {
  void qc.invalidateQueries({ queryKey: AK.counters });
  void qc.invalidateQueries({ queryKey: ['ashtanga', 'radar'] });
};

/** Save part of a day (optimistic; last write wins on the server). */
export function useSaveDay(date: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: DayPatch) => api<Day>(`/ashtanga/days/${date}`, { method: 'PUT', body: { ...patch, clientUpdatedAt: new Date().toISOString() } }),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: AK.day(date) });
      const prev = qc.getQueryData<Day>(AK.day(date));
      if (prev) qc.setQueryData<Day>(AK.day(date), { ...prev, ...patch });
      return { prev };
    },
    onError: (_e, _p, ctx) => ctx?.prev && qc.setQueryData(AK.day(date), ctx.prev),
    onSuccess: (row) => {
      qc.setQueryData(AK.day(date), row);
      refreshScores(qc);
    },
  });
}

/** Add a finished timer to today (server adds atomically, so two devices never overwrite). */
export function useAddTimer(date: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { limb: TimerLimb; seconds: number }) => api<Day>('/ashtanga/timers', { method: 'POST', body: { ...input, date } }),
    onSuccess: (row) => {
      qc.setQueryData(AK.day(date), row);
      refreshScores(qc);
    },
  });
}

export function useJournal(limb?: Limb) {
  const { signedIn } = useSession();
  return useInfiniteQuery({
    queryKey: AK.journal(limb),
    queryFn: ({ pageParam }) => api<Page<JournalEntry>>('/ashtanga/journal', { query: { limit: 20, cursor: pageParam, limb } }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextCursor,
    enabled: signedIn,
    meta: { persist: false },
  });
}

export type EntryInput = { date: string; limb: Limb | null; promptId: string | null; title: string | null; body: string; mood: string | null };

export function useSaveEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: EntryInput & { id?: string }) => {
      const body = { ...input, clientUpdatedAt: new Date().toISOString() };
      return id ? api<JournalEntry>(`/ashtanga/journal/${id}`, { method: 'PATCH', body }) : api<JournalEntry>('/ashtanga/journal', { method: 'POST', body: { ...body, id: newIdempotencyKey() } });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['ashtanga', 'journal'] });
      void qc.invalidateQueries({ queryKey: ['ashtanga', 'day'] });
      refreshScores(qc);
    },
  });
}

export function useDeleteEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/ashtanga/journal/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['ashtanga', 'journal'] }),
  });
}
