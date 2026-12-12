'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ApiError } from '@/lib/api';
import { DisplaySync } from './display-prefs';
import { LocaleSync } from './locale-provider';
import { SessionSync } from './session';

function makeClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 24 * 60 * 60_000,
        // Client errors (404, 403, validation) will not fix themselves; network errors might.
        retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
        refetchOnWindowFocus: false,
      },
    },
  });
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(makeClient);
  return (
    <QueryClientProvider client={client}>
      <LocaleSync />
      <DisplaySync />
      <SessionSync />
      {children}
    </QueryClientProvider>
  );
}
