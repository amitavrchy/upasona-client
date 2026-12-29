'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { api, ApiError, configureApi } from '@/lib/api';
import { hasSessionFlag } from '@/lib/auth';
import { isLocale, LOCALE_KEY } from '@/lib/i18n';
import { del } from 'idb-keyval';
import { PERSIST_KEY } from '@/lib/persist';
import { setLocale } from './locale-provider';
import { setTextSize, setThemePref } from './display-prefs';
import { TEXT_KEY, THEME_KEY } from '@/lib/display';
import { textSizeOf } from '@/lib/profile';
import { clearCachedPages } from './sw-register';
import { getSyncEngine } from './sync-provider';
import { unregisterPush } from './push';

export type Me = {
  id: string;
  email: string | null;
  phone: string | null;
  name: string | null;
  role: string;
  avatarUrl?: string | null;
  locale: string | null;
  timezone: string | null;
  regionId: string | null;
  tradition: string | null;
  fontScale: number | null;
  theme: 'system' | 'light' | 'dark' | null;
  analyticsConsent: boolean | null;
  createdAt: string;
};

const EVENT = 'upasona-session';

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('focus', onChange);
  document.addEventListener('visibilitychange', onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('focus', onChange);
    document.removeEventListener('visibilitychange', onChange);
  };
}

/** Call after signing in or out so every component re-reads the session flag. */
export function notifySessionChanged() {
  window.dispatchEvent(new Event(EVENT));
}

/** The readable session cookie flag (cleared together with the httpOnly tokens). */
export const useSessionFlag = () => useSyncExternalStore(subscribe, () => hasSessionFlag(document.cookie), () => false);

export const ME_KEY = ['me'] as const;

/** Who is signed in. Guests get `signedIn: false` and can still use public content. */
export function useSession() {
  const flag = useSessionFlag();
  const me = useQuery({
    queryKey: ME_KEY,
    queryFn: () => api<Me>('/me'),
    enabled: flag,
    staleTime: 5 * 60_000,
  });
  const authFailed = me.error instanceof ApiError && me.error.isAuth;
  return {
    signedIn: flag && !authFailed,
    /** True until we know whether the stored session is still valid. */
    checking: flag && me.isPending && !authFailed,
    user: flag && !authFailed ? (me.data ?? null) : null,
    error: authFailed ? null : me.error,
  };
}

export function useSignOut() {
  const qc = useQueryClient();
  const router = useRouter();
  return useCallback(
    async (all = false, opts: { accountDeleted?: boolean } = {}) => {
      // Send queued edits while the session still exists, then forget them on this device.
      const sync = getSyncEngine();
      if (!opts.accountDeleted) await sync.sync().catch(() => undefined);
      await sync.reset();
      // Stop pushes for this account on this browser.
      await unregisterPush();
      await fetch(`/api/auth/logout${all ? '?all=1' : ''}`, { method: 'POST' }).catch(() => undefined);
      qc.clear();
      // Nothing from this account stays on the device.
      await del(PERSIST_KEY).catch(() => undefined);
      clearCachedPages();
      notifySessionChanged();
      router.replace('/login');
    },
    [qc, router],
  );
}

/**
 * Wires the API client to the session: when the BFF reports the session ended, drop account
 * data. After sign-in, adopt the language saved on the profile if this device has no choice yet.
 */
export function SessionSync() {
  const qc = useQueryClient();
  const { user } = useSession();

  useEffect(() => {
    configureApi({
      onSessionEnded: () => {
        qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'public' });
        notifySessionChanged();
      },
    });
  }, [qc]);

  useEffect(() => {
    if (!user?.locale || !isLocale(user.locale)) return;
    try {
      if (!localStorage.getItem(LOCALE_KEY)) setLocale(user.locale);
    } catch {
      // Storage blocked: keep the current language.
    }
  }, [user?.locale]);

  // Same for theme and text size: the account's choice applies on a device that has none yet.
  useEffect(() => {
    if (!user) return;
    try {
      if (!localStorage.getItem(THEME_KEY) && user.theme && user.theme !== 'system') setThemePref(user.theme);
      if (!localStorage.getItem(TEXT_KEY) && user.fontScale && user.fontScale !== 1) setTextSize(textSizeOf(user.fontScale));
    } catch {
      // Storage blocked: keep the defaults.
    }
  }, [user]);

  return null;
}
