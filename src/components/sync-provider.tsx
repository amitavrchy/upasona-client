'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createStore, del, get, set } from 'idb-keyval';
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { SyncEngine, type KV, type SyncStatus } from '@/lib/sync/engine';
import { queryRootFor, SYNC_DOMAINS, type SyncDomain } from '@/lib/sync/domains';
import { localView, type SyncRecord } from '@/lib/sync/queue';
import { useSession } from './session';

function idbKV(): KV {
  const store = createStore('upasona-sync', 'kv');
  return { get: (k) => get(k, store), set: (k, v) => set(k, v, store), del: (k) => del(k, store) };
}

function memoryKV(): KV {
  const m = new Map<string, unknown>();
  return { get: async (k) => m.get(k) as never, set: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}

const SyncContext = createContext<SyncEngine | null>(null);

let engine: SyncEngine | null = null;
/** One engine per tab; IndexedDB when available. */
export function getSyncEngine() {
  engine ??= new SyncEngine(typeof indexedDB === 'undefined' ? memoryKV() : idbKV(), { domains: [...SYNC_DOMAINS] });
  return engine;
}

const PERIOD = 5 * 60_000;

/** Runs sync while signed in: at start, when back online or visible, and every five minutes. */
export function SyncProvider({ children }: { children: ReactNode }) {
  const [sync] = useState(() => (typeof window === 'undefined' ? null : getSyncEngine()));
  const { signedIn } = useSession();
  const qc = useQueryClient();

  useEffect(() => {
    if (!sync) return;
    return sync.onChange((domains, source) => {
      // Local edits only refresh local views (screens update optimistically); server data
      // is refetched once a pull confirms the change.
      if (source === 'remote') for (const root of new Set(domains.map(queryRootFor))) void qc.invalidateQueries({ queryKey: [root] });
      void qc.invalidateQueries({ queryKey: ['sync-local'] });
    });
  }, [sync, qc]);

  useEffect(() => {
    if (!sync || !signedIn) return;
    const run = () => {
      if (navigator.onLine) sync.sync().catch(() => undefined);
    };
    void sync.init().then(run);
    const onVisible = () => document.visibilityState === 'visible' && run();
    window.addEventListener('online', run);
    document.addEventListener('visibilitychange', onVisible);
    const id = setInterval(run, PERIOD);
    return () => {
      window.removeEventListener('online', run);
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(id);
    };
  }, [sync, signedIn]);

  return <SyncContext.Provider value={sync}>{children}</SyncContext.Provider>;
}

const IDLE: SyncStatus = { pending: 0, syncing: false, lastSyncedAt: null, error: null };
const noopSub = () => () => undefined;

export function useSyncStatus(): SyncStatus {
  const sync = useContext(SyncContext);
  return useSyncExternalStore(sync?.subscribeStatus ?? noopSub, sync?.getStatus ?? (() => IDLE), () => IDLE);
}

/**
 * Queue an offline-safe write. It is pushed right away when online, otherwise on reconnect.
 * Returns the stored record (with `clientUpdatedAt`).
 */
export function useEnqueue() {
  const sync = useContext(SyncContext);
  return async (domain: SyncDomain, record: Omit<SyncRecord, 'clientUpdatedAt'> & { clientUpdatedAt?: string }) => {
    const s = sync ?? getSyncEngine();
    const stored = await s.enqueue(domain, record);
    if (navigator.onLine) s.sync().catch(() => undefined);
    return stored;
  };
}

/** A domain as this device knows it: last pull plus unsent edits (works offline). */
export function useLocalRecords<T = Record<string, unknown>>(domain: SyncDomain) {
  const sync = useContext(SyncContext);
  return useQuery({
    queryKey: ['sync-local', domain],
    queryFn: async () => {
      const s = sync ?? getSyncEngine();
      return localView<T>(await s.mirror(), await s.outbox(), domain);
    },
    meta: { persist: false },
    networkMode: 'always',
    staleTime: 0,
  });
}
