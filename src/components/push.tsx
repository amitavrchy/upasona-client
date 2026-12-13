'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { api } from '@/lib/api';
import { FIREBASE_CONFIG, PUSH_TOKEN_KEY, pushState, type FirebaseWebConfig, type PushState } from '@/lib/push';
import { useLocale, useT } from './locale-provider';
import { useSession } from './session';
import { INBOX_KEY } from './shell-frame';

const EVENT = 'upasona-push';

function readToken() {
  try {
    return localStorage.getItem(PUSH_TOKEN_KEY);
  } catch {
    return null;
  }
}
function writeToken(token: string | null) {
  try {
    if (token) localStorage.setItem(PUSH_TOKEN_KEY, token);
    else localStorage.removeItem(PUSH_TOKEN_KEY);
  } catch {
    // Storage blocked: registration still works for this visit.
  }
  window.dispatchEvent(new Event(EVENT));
}

const browserSupportsPush = () => typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;

async function messagingFor(config: FirebaseWebConfig) {
  const [{ initializeApp, getApps }, m] = await Promise.all([import('firebase/app'), import('firebase/messaging')]);
  if (!(await m.isSupported())) return null;
  const app = getApps()[0] ?? initializeApp(config);
  return { messaging: m.getMessaging(app), m };
}

/** The service worker that receives pushes (registered here too when the PWA worker is off, e.g. dev). */
async function pushRegistration() {
  const existing = await navigator.serviceWorker.getRegistration('/');
  if (existing) return existing;
  return navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
}

/** Get an FCM token for this browser and register it with the API. Returns the token. */
async function registerDevice(locale: string): Promise<string | null> {
  if (!FIREBASE_CONFIG || !browserSupportsPush()) return null;
  const fb = await messagingFor(FIREBASE_CONFIG);
  if (!fb) return null;
  const token = await fb.m.getToken(fb.messaging, { vapidKey: FIREBASE_CONFIG.vapidKey, serviceWorkerRegistration: await pushRegistration() });
  if (!token) return null;
  await api('/notifications/devices', {
    method: 'POST',
    body: { platform: 'web', fcmToken: token, locale, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, appVersion: 'web' },
  });
  writeToken(token);
  return token;
}

/** Sign-out / turn off: remove this browser from the account (best effort, never throws). */
export async function unregisterPush() {
  const token = readToken();
  if (!token) return;
  await api(`/notifications/devices/${encodeURIComponent(token)}`, { method: 'DELETE' }).catch(() => undefined);
  if (FIREBASE_CONFIG) {
    try {
      const fb = await messagingFor(FIREBASE_CONFIG);
      if (fb) await fb.m.deleteToken(fb.messaging);
    } catch {
      // The token is already unlinked from the account.
    }
  }
  writeToken(null);
}

function subscribe(fn: () => void) {
  window.addEventListener(EVENT, fn);
  window.addEventListener('storage', fn);
  window.addEventListener('focus', fn);
  return () => {
    window.removeEventListener(EVENT, fn);
    window.removeEventListener('storage', fn);
    window.removeEventListener('focus', fn);
  };
}

function snapshot(): PushState {
  return pushState({
    configured: !!FIREBASE_CONFIG,
    supported: browserSupportsPush(),
    permission: typeof Notification === 'undefined' ? null : Notification.permission,
    hasToken: !!readToken(),
  });
}

export function usePushState(): PushState {
  return useSyncExternalStore(subscribe, snapshot, () => 'not-configured' as PushState);
}

/**
 * While signed in with push on: refresh the token registration once per visit (tokens rotate)
 * and refresh the inbox when a push arrives with the app in the foreground.
 */
export function PushSync() {
  const { signedIn } = useSession();
  const state = usePushState();
  const locale = useLocale();
  const qc = useQueryClient();

  useEffect(() => {
    if (!signedIn || state !== 'on' || !FIREBASE_CONFIG) return;
    let unsub: (() => void) | undefined;
    let cancelled = false;
    void registerDevice(locale).catch(() => undefined);
    void messagingFor(FIREBASE_CONFIG)
      .then((fb) => {
        if (fb && !cancelled) unsub = fb.m.onMessage(fb.messaging, () => void qc.invalidateQueries({ queryKey: INBOX_KEY }));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [signedIn, state, locale, qc]);

  // The service worker tells open tabs when a push arrived (also covers background tabs).
  useEffect(() => {
    if (!signedIn || !('serviceWorker' in navigator)) return;
    const onMsg = (e: MessageEvent) => {
      if ((e.data as { type?: string } | null)?.type === 'PUSH_RECEIVED') void qc.invalidateQueries({ queryKey: INBOX_KEY });
    };
    navigator.serviceWorker.addEventListener('message', onMsg);
    return () => navigator.serviceWorker.removeEventListener('message', onMsg);
  }, [signedIn, qc]);

  return null;
}

/** Settings card: turn browser notifications on or off for this account. */
export function PushCard() {
  const t = useT();
  const locale = useLocale();
  const state = usePushState();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const enable = useCallback(async () => {
    setBusy(true);
    setError(false);
    try {
      const permission = await Notification.requestPermission();
      window.dispatchEvent(new Event(EVENT));
      if (permission === 'granted' && !(await registerDevice(locale))) setError(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }, [locale]);

  const disable = useCallback(async () => {
    setBusy(true);
    await unregisterPush();
    setBusy(false);
  }, []);

  return (
    <section className="card stack" aria-labelledby="push-h">
      <h2 id="push-h">{t('notif.browser')}</h2>
      <p role="status" className="muted small">
        {state === 'not-configured'
          ? t('notif.notConfigured')
          : state === 'unsupported'
            ? t('notif.unsupported')
            : state === 'blocked'
              ? t('notif.browserBlocked')
              : state === 'on'
                ? t('notif.browserOn')
                : t('notif.browserOffHelp')}
      </p>
      {error ? (
        <p className="notice notice-error small" role="alert">
          {t('common.error')}
        </p>
      ) : null}
      {state === 'off' ? (
        <button type="button" className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => void enable()}>
          {t('notif.enableBrowser')}
        </button>
      ) : null}
      {state === 'on' ? (
        <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => void disable()}>
          {t('notif.disableBrowser')}
        </button>
      ) : null}
    </section>
  );
}
