'use client';

import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { api } from '@/lib/api';
import { AppShell } from './app-shell';
import { MiniPlayer } from './audio/mini-player';
import { AudioPlayerProvider } from './audio/player';
import { KidModeGuard } from './kids/kid-mode';
import { OfflineBanner } from './connectivity';
import { FlashNotice } from './ui';
import { useSession } from './session';

export type InboxItem = { id: string; category: string; title: string; body: string; openedAt: string | null; createdAt: string };

export const INBOX_KEY = ['inbox'] as const;

/** App shell with live account data (unread inbox count for the badge). */
export function ShellFrame({ children }: { children: ReactNode }) {
  const { signedIn } = useSession();
  const inbox = useQuery({ queryKey: INBOX_KEY, queryFn: () => api<InboxItem[]>('/notifications/inbox'), enabled: signedIn, refetchInterval: 5 * 60_000 });
  const unread = signedIn ? (inbox.data ?? []).filter((n) => !n.openedAt).length : 0;
  return (
    <AudioPlayerProvider>
      <AppShell unread={unread} banner={<><OfflineBanner /><FlashNotice /></>} player={<MiniPlayer />}>
        <KidModeGuard />
        {children}
      </AppShell>
    </AudioPlayerProvider>
  );
}
