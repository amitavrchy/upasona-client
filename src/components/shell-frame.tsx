'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { isPublicPath, loginUrl } from '@/lib/gate';
import { api } from '@/lib/api';
import { AppShell } from './app-shell';
import { MiniPlayer } from './audio/mini-player';
import { AudioPlayerProvider } from './audio/player';
import { KidModeGuard } from './kids/kid-mode';
import { OfflineBanner } from './connectivity';
import { FlashNotice, useHydrated } from './ui';
import { useSession, useSessionFlag } from './session';

export type InboxItem = { id: string; category: string; title: string; body: string; openedAt: string | null; createdAt: string };

export const INBOX_KEY = ['inbox'] as const;

/**
 * The proxy sends signed-out visitors to /login before a page renders; this covers a session
 * that ends while the app is open (sign-out, expiry, or a page served from the offline cache).
 * Legal pages and shared links stay open to everyone.
 */
function useSignInGate() {
  const hydrated = useHydrated();
  const flag = useSessionFlag();
  const router = useRouter();
  // Read after hydration only (usePathname would block prerendering dynamic routes); the proxy
  // re-checks every navigation anyway.
  const out = hydrated && !flag && !isPublicPath(window.location.pathname);
  useEffect(() => {
    if (out) router.replace(loginUrl(window.location.pathname, window.location.search));
  }, [out, router]);
  return out;
}

/** App shell with live account data (unread inbox count for the badge). */
export function ShellFrame({ children }: { children: ReactNode }) {
  const { signedIn } = useSession();
  const blocked = useSignInGate();
  const inbox = useQuery({ queryKey: INBOX_KEY, queryFn: () => api<InboxItem[]>('/notifications/inbox'), enabled: signedIn, refetchInterval: 5 * 60_000 });
  const unread = signedIn ? (inbox.data ?? []).filter((n) => !n.openedAt).length : 0;
  if (blocked) return null;
  return (
    <AudioPlayerProvider>
      <AppShell unread={unread} banner={<><OfflineBanner /><FlashNotice /></>} player={<MiniPlayer />}>
        <KidModeGuard />
        {children}
      </AppShell>
    </AudioPlayerProvider>
  );
}
