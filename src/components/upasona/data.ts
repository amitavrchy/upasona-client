'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, newIdempotencyKey } from '@/lib/api';
import { guestToday, logRecord, withLog, type History, type Schedule, type Slot, type Stats, type Today, type UpasonaLog, type UpasonaSettings } from '@/lib/upasona';
import { useSession } from '../session';
import { useEnqueue } from '../sync-provider';

// Every key starts with 'upasona' so a sync pull of upasona_logs/settings refreshes them.
export const K = {
  today: ['upasona', 'today'] as const,
  guestToday: ['upasona', 'guest-today'] as const,
  stats: ['upasona', 'stats'] as const,
  history: (from: string, to: string) => ['upasona', 'history', from, to] as const,
  summary: (year: number) => ['upasona', 'summary', year] as const,
  settings: ['upasona', 'settings'] as const,
};

/** Today's two sessions: the account's view when signed in, else from the public schedule. */
export function useToday() {
  const { signedIn, checking } = useSession();
  const mine = useQuery({ queryKey: K.today, queryFn: () => api<Today>('/upasona/today'), enabled: signedIn, refetchInterval: 5 * 60_000 });
  const guest = useQuery({
    queryKey: K.guestToday,
    queryFn: async () => guestToday(await api<Schedule>('/upasona/schedule', { query: { days: 1 } }), Date.now()),
    enabled: !signedIn && !checking,
    staleTime: 5 * 60_000,
  });
  return signedIn ? mine : guest;
}

export function useStats(enabled = true) {
  const { signedIn } = useSession();
  return useQuery({ queryKey: K.stats, queryFn: () => api<Stats>('/upasona/stats'), enabled: signedIn && enabled });
}

export function useHistory(from: string, to: string) {
  const { signedIn } = useSession();
  return useQuery({ queryKey: K.history(from, to), queryFn: () => api<History>('/upasona/history', { query: { from, to } }), enabled: signedIn, placeholderData: (prev) => prev });
}

export function useSummary(year: number) {
  const { signedIn } = useSession();
  return useQuery({
    queryKey: K.summary(year),
    queryFn: () => api<{ year: number; months: (Stats['thisMonth'] & { month: number })[] }>('/upasona/summary', { query: { year } }),
    enabled: signedIn,
  });
}

/**
 * Log a completion or skip. Goes through the sync outbox, so it works offline and is applied
 * once; today's card updates right away.
 */
export function useLogSlot() {
  const qc = useQueryClient();
  const enqueue = useEnqueue();
  return useMutation({
    networkMode: 'always',
    mutationFn: async (input: { date: string; slot: Slot; status: 'completed' | 'skipped'; sessionId?: string | null; durationSeconds?: number; logId?: string }) => {
      const record = logRecord({ ...input, id: input.logId ?? newIdempotencyKey() });
      await enqueue('upasona_logs', record);
      return record;
    },
    onSuccess: (record) => {
      const log: UpasonaLog = { ...record, completedAt: record.completedAt ?? null };
      qc.setQueryData<Today>(K.today, (t) => (t ? withLog(t, record.slot, log) : t));
    },
  });
}

/** Undo a logged session (online only: the server removes it on every device). */
export function useUndoLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/upasona/logs/${id}`, { method: 'DELETE' }),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['upasona'] }),
  });
}

export function useUpasonaSettings() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: K.settings, queryFn: () => api<UpasonaSettings>('/upasona/settings'), enabled: signedIn });
}

export function useSaveUpasonaSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (s: UpasonaSettings) => {
      const { morning, evening, snoozeMinutes, missedNudge } = s;
      const slot = (p: UpasonaSettings['morning']) => ({ ...p, window: p.window && p.window.start && p.window.end ? { start: p.window.start.slice(0, 5), end: p.window.end.slice(0, 5) } : null });
      return api<UpasonaSettings>('/upasona/settings', {
        method: 'PUT',
        body: { morning: slot(morning), evening: slot(evening), snoozeMinutes, missedNudge, clientUpdatedAt: new Date().toISOString() },
      });
    },
    onSuccess: (row) => {
      qc.setQueryData(K.settings, row);
      void qc.invalidateQueries({ queryKey: K.today });
    },
  });
}
