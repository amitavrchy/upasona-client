'use client';

import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { del, get, set } from 'idb-keyval';
import { useState, type ReactNode } from 'react';
import { ApiError } from '@/lib/api';
import { PERSIST_BUSTER, PERSIST_KEY, PERSIST_MAX_AGE, shouldPersist } from '@/lib/persist';
import { DisplaySync } from './display-prefs';
import { LocaleSync } from './locale-provider';
import { SessionSync } from './session';
import { ServiceWorkerRegister } from './sw-register';
import { SyncProvider } from './sync-provider';
import { PushSync } from './push';

function makeClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        // Long enough for the persisted copy to be useful offline.
        gcTime: PERSIST_MAX_AGE,
        // Client errors (404, 403, validation) will not fix themselves; network errors might.
        retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
        refetchOnWindowFocus: false,
      },
    },
  });
}

function makePersister() {
  const storage =
    typeof window !== 'undefined' && 'indexedDB' in window
      ? { getItem: (k: string) => get<string>(k).then((v) => v ?? null), setItem: (k: string, v: string) => set(k, v), removeItem: (k: string) => del(k) }
      : undefined;
  return createAsyncStoragePersister({ storage, key: PERSIST_KEY, throttleTime: 1000 });
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(makeClient);
  const [persister] = useState(makePersister);
  return (
    <PersistQueryClientProvider
      client={client}
      persistOptions={{ persister, maxAge: PERSIST_MAX_AGE, buster: PERSIST_BUSTER, dehydrateOptions: { shouldDehydrateQuery: shouldPersist } }}
    >
      <LocaleSync />
      <DisplaySync />
      <SessionSync />
      <ServiceWorkerRegister />
      <PushSync />
      <SyncProvider>{children}</SyncProvider>
    </PersistQueryClientProvider>
  );
}
